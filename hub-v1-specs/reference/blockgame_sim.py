#!/usr/bin/env python3
"""
[Block game — name TBD] reference engine: 8x8 block placement game for Cinderlamp Hub.
Cinderlamp Hub 5th beta game. Spec: /workspace/hub-v1-specs/blockgame.md

Usage:
  python3 blockgame_sim.py selftest                 # engine unit tests
  python3 blockgame_sim.py daily [START] [DAYS]     # 30-day daily benchmark + target calibration (default 2026-12-18, 30)
  python3 blockgame_sim.py endless [RUNS]           # endless benchmark (default 5 runs per bot)
  python3 blockgame_sim.py vectors                  # writes blockgame_test_vectors.json
  python3 blockgame_sim.py all

Board encoding: 64-cell rows as strings of "." (empty), "#" (filled stone), "o" (empty dewdrop marker), "*" (stone covering a dewdrop).
"""
import hashlib, json, sys, time, datetime, statistics, os, itertools

M32 = 0xFFFFFFFF
GAME_ID = "blockgame"
SALT = GAME_ID + "-v1"
N = 8
FULL = 0xFF

# ----------------------------------------------------------------------------- PRNG (same as Ember 2048)
class Xoshiro128ss:
    """xoshiro128** 1.1 on uint32 words. Portable to JS (>>> 0, Math.imul) and Swift/Kotlin (UInt32)."""
    __slots__ = ("s",)
    def __init__(self, words):
        s = [w & M32 for w in words]
        if not any(s):
            s = [0x9E3779B9, 0x243F6A88, 0xB7E15162, 0x5851F42D]
        self.s = s
    @staticmethod
    def _rotl(x, k):
        return ((x << k) | (x >> (32 - k))) & M32
    def next_u32(self):
        s0, s1, s2, s3 = self.s
        result = (self._rotl((s1 * 5) & M32, 7) * 9) & M32
        t = (s1 << 9) & M32
        s2 ^= s0; s3 ^= s1; s1 ^= s2; s0 ^= s3; s2 ^= t
        s3 = self._rotl(s3, 11)
        self.s = [s0, s1, s2, s3]
        return result
    def uniform(self, n):
        """Unbiased integer in [0, n) by rejection sampling."""
        limit = ((1 << 32) // n) * n
        while True:
            x = self.next_u32()
            if x < limit:
                return x % n
    def state(self):
        return list(self.s)

def seed_words(key):
    d = hashlib.sha256(key.encode("utf-8")).digest()
    return [int.from_bytes(d[i:i + 4], "little") for i in range(0, 32, 4)]

# ----------------------------------------------------------------------------- Pieces
# Rotation is OFF: every orientation is its own piece. Cells as (row, col) offsets, normalised to min 0.
def _norm(cells):
    r0 = min(r for r, c in cells); c0 = min(c for r, c in cells)
    return tuple(sorted((r - r0, c - c0) for r, c in cells))

def _rot(cells):
    return _norm([(-c, r) for r, c in cells])

def _orients(cells):
    out = []; cur = _norm(cells)
    for _ in range(4):
        if cur not in out:
            out.append(cur)
        cur = _rot(cur)
    return out

_DEF = [
    # (family, base cells, weight per orientation, tier)
    ("O1",   [(0,0)], 4, "small"),
    ("I2",   [(0,0),(0,1)], 6, "small"),
    ("I3",   [(0,0),(0,1),(0,2)], 7, "small"),
    ("V3",   [(0,0),(1,0),(1,1)], 6, "small"),
    ("I4",   [(0,0),(0,1),(0,2),(0,3)], 6, "mid"),
    ("O4",   [(0,0),(0,1),(1,0),(1,1)], 8, "mid"),
    ("T4",   [(0,0),(0,1),(0,2),(1,1)], 4, "mid"),
    ("S4",   [(0,1),(0,2),(1,0),(1,1)], 3, "mid"),
    ("Z4",   [(0,0),(0,1),(1,1),(1,2)], 3, "mid"),
    ("J4",   [(0,1),(1,1),(2,0),(2,1)], 4, "mid"),
    ("L4",   [(0,0),(1,0),(2,0),(2,1)], 4, "mid"),
    ("I5",   [(0,0),(0,1),(0,2),(0,3),(0,4)], 5, "mid"),
    ("P5",   [(0,0),(0,1),(1,0),(1,1),(2,0)], 4, "mid"),
    ("U5",   [(0,0),(0,2),(1,0),(1,1),(1,2)], 3, "mid"),
    ("V5",   [(0,0),(1,0),(2,0),(2,1),(2,2)], 3, "mid"),
    ("W5",   [(0,0),(1,0),(1,1),(2,1),(2,2)], 2, "mid"),
    ("T5",   [(0,0),(0,1),(0,2),(1,1),(2,1)], 2, "mid"),
    ("R6",   [(0,0),(0,1),(0,2),(1,0),(1,1),(1,2)], 4, "big"),
    ("O9",   [(r,c) for r in range(3) for c in range(3)], 3, "big"),
]
PIECES = []   # list of dicts: id, cells, w, h, size, weight, tier, rowmasks
for fam, base, wgt, tier in _DEF:
    for k, o in enumerate(_orients(base)):
        h = max(r for r, c in o) + 1; w = max(c for r, c in o) + 1
        rm = [0] * h
        for r, c in o:
            rm[r] |= 1 << c
        pid = fam if len(_orients(base)) == 1 else "%s_%d" % (fam, k)
        PIECES.append(dict(id=pid, family=fam, cells=o, w=w, h=h, size=len(o), weight=wgt, tier=tier, rowmasks=tuple(rm)))
PIDX = {p["id"]: i for i, p in enumerate(PIECES)}
TOTAL_W = sum(p["weight"] for p in PIECES)

def weighted_pick(rng, allowed=None):
    """Pick a piece index by weight. allowed = list of indices (None = all). Draw: uniform(rng, sum of allowed weights),
    then walk allowed indices in ascending index order subtracting weights."""
    idxs = list(range(len(PIECES))) if allowed is None else allowed
    tot = sum(PIECES[i]["weight"] for i in idxs)
    x = rng.uniform(tot)
    for i in idxs:
        if x < PIECES[i]["weight"]:
            return i
        x -= PIECES[i]["weight"]
    return idxs[-1]

# ----------------------------------------------------------------------------- Board (rows as 8-bit ints, bit c = column c)
def place_masks(board, pi, r, c):
    p = PIECES[pi]
    return [(p["rowmasks"][k] << c) for k in range(p["h"])]

def fits(board, pi, r, c):
    p = PIECES[pi]
    if r < 0 or c < 0 or r + p["h"] > N or c + p["w"] > N:
        return False
    for k in range(p["h"]):
        if board[r + k] & (p["rowmasks"][k] << c):
            return False
    return True

def any_fit(board, pi):
    p = PIECES[pi]
    for r in range(N - p["h"] + 1):
        for c in range(N - p["w"] + 1):
            ok = True
            for k in range(p["h"]):
                if board[r + k] & (p["rowmasks"][k] << c):
                    ok = False; break
            if ok:
                return True
    return False

def placements(board, pi):
    p = PIECES[pi]; out = []
    for r in range(N - p["h"] + 1):
        for c in range(N - p["w"] + 1):
            ok = True
            for k in range(p["h"]):
                if board[r + k] & (p["rowmasks"][k] << c):
                    ok = False; break
            if ok:
                out.append((r, c))
    return out

def popcount(x):
    return bin(x).count("1")

def full_lines(board):
    rows = [r for r in range(N) if board[r] == FULL]
    cols = [c for c in range(N) if all((board[r] >> c) & 1 for r in range(N))]
    return rows, cols

# ----------------------------------------------------------------------------- Scoring constants
PLACE_PER_CELL = 1
LINE_POINTS = 10
MULTI_BONUS = {0: 0, 1: 0, 2: 20, 3: 60, 4: 120, 5: 200}
MULTI_BONUS_6PLUS = 300
COMBO_STEP = 0.5
COMBO_MAX_MULT = 4.0      # reached at combo 7
BLOOM_POINTS = 25
BOARD_CLEAR_BONUS = 300

def multi_bonus(lines):
    if lines >= 6: return MULTI_BONUS_6PLUS
    return MULTI_BONUS[lines]

def combo_mult(combo):
    return min(COMBO_MAX_MULT, 1.0 + COMBO_STEP * max(0, combo - 1))

# ----------------------------------------------------------------------------- Daily score tiers (DECIDED, ALPHA Dec 24)
# Tier 1 = Daily clear (200). Tiers 2 and 3 = chase tiers, calibrated on the 30-day benchmark as the casual-bot and
# strong-bot medians of the score after 35 placements (window chosen inside 30-40). Fixed for every Hub day.
DAILY_TARGET = 200
TIER_SCORES = (200, 480, 660)          # tier 1 Kindled, tier 2 Glowing, tier 3 Blazing
TIER_NAMES = {0: None, 1: "Kindled", 2: "Glowing", 3: "Blazing"}
TIER_WINDOW = 35                      # placements used for calibration only; tiers themselves use the attempt's best score
DAILY_CLEAR_COINS = 10                # tier 1, standard Daily Coins
CHASE_COINS = {2: 3, 3: 5}             # each chase tier, once per Hub day, cumulative (tier 3 pays +3 and +5)
HUB_DAILY_COIN_CAP = 30               # shared across the hub per Hub day

def daily_tier(score):
    """Highest Daily tier reached by a score: 0 (below target), 1, 2 or 3."""
    t = 0
    for i, th in enumerate(TIER_SCORES):
        if score >= th:
            t = i + 1
    return t

def daily_coins_earned(best_tier):
    """Coins the block game Daily has earned for a Hub day once its best credited attempt reached best_tier (before the hub cap)."""
    if best_tier < 1:
        return 0
    return DAILY_CLEAR_COINS + sum(CHASE_COINS[t] for t in (2, 3) if best_tier >= t)

def daily_coin_award(prev_best_tier, new_best_tier, credited, hub_coins_already_today):
    """Coins to grant when an attempt raises the Hub day's best tier.
    Chase tiers pay only on a credited Daily (tier 1 reached and credited). Everything counts against the shared 30 cap."""
    if not credited:
        return 0
    delta = max(0, daily_coins_earned(new_best_tier) - daily_coins_earned(prev_best_tier))
    room = max(0, HUB_DAILY_COIN_CAP - hub_coins_already_today)
    return min(delta, room)

# ----------------------------------------------------------------------------- Hub day (03:00 -> 03:00 local)
HUB_ROLLOVER_HOUR = 3
GRACE_MINUTES = 30   # a daily started before 03:00 and finished by 03:30 still counts for the previous Hub day

def hub_day_of(local_dt):
    """Hub day ISO date for a naive local datetime: (local time - 3h).date(). 00:00-02:59 belongs to the previous day."""
    return (local_dt - datetime.timedelta(hours=HUB_ROLLOVER_HOUR)).date().isoformat()

def daily_credit(started_at, finished_at):
    """Credit attribution for a Daily board. started_at / finished_at are naive local datetimes.
    The board belongs to the Hub day in which it was STARTED.
    Credited if finished before 03:00 at the end of that Hub day, or by 03:30 (inclusive) when started before that 03:00."""
    day = hub_day_of(started_at)
    d = datetime.date.fromisoformat(day)
    end = datetime.datetime.combine(d + datetime.timedelta(days=1), datetime.time(HUB_ROLLOVER_HOUR, 0))
    grace_end = end + datetime.timedelta(minutes=GRACE_MINUTES)
    if finished_at < end:
        return dict(hub_day=day, credited=True, reason="within_hub_day")
    if started_at < end and finished_at <= grace_end:
        return dict(hub_day=day, credited=True, reason="grace_0330")
    return dict(hub_day=day, credited=False, reason="practice_after_grace")

# ----------------------------------------------------------------------------- Streams
class Streams:
    def __init__(self, key_base):
        self.deal = Xoshiro128ss(seed_words(key_base + "|deal")[0:4])
        self.swap = Xoshiro128ss(seed_words(key_base + "|swap")[0:4])
        self.dewd = Xoshiro128ss(seed_words(key_base + "|dewdrop")[0:4])

def daily_streams(date_iso):
    return Streams(date_iso + SALT)

def endless_streams(run_seed_hex):
    return Streams(run_seed_hex + GAME_ID + "-endless-v1")

DEWDROPS_PER_BOARD = 4

def dewdrop_cells(rng, n=DEWDROPS_PER_BOARD):
    """Seeded dewdrop markers on the empty starting board: one per 4x4 quadrant (keeps them spread out), quadrant order TL, TR, BL, BR."""
    quads = [(0, 0), (0, 4), (4, 0), (4, 4)][:n]
    out = []
    for qr, qc in quads:
        k = rng.uniform(16)
        out.append((qr + k // 4) * N + (qc + k % 4))
    return out

# ----------------------------------------------------------------------------- Game

class Game:
    def __init__(self, streams, mode="daily"):
        self.st = streams; self.mode = mode
        self.board = [0] * N
        self.dew = set(dewdrop_cells(streams.dewd))
        self.score = 0; self.placements = 0; self.tray_no = 0
        self.combo = 0; self.max_combo = 0
        self.lines_total = 0; self.max_lines_move = 0; self.blooms = 0; self.board_clears = 0
        self.swaps_used = 0; self.continues_used = 0
        self.swap_log = []
        self.tray = [None, None, None]
        self.refill()

    # --- dealing
    def refill(self):
        """Pure seeded stream: 3 independent weighted picks from the deal stream, independent of the board."""
        self.tray = [weighted_pick(self.st.deal) for _ in range(3)]
        self.tray_no += 1
        return self.tray

    def swap(self, slot):
        """Replace tray[slot] with the next piece from the swap stream (pure weighted pick, never board-dependent)."""
        if self.tray[slot] is None:
            return None
        p = weighted_pick(self.st.swap)
        self.tray[slot] = p; self.swaps_used += 1; self.swap_log.append(p)
        return p

    def remaining(self):
        return [i for i, p in enumerate(self.tray) if p is not None]

    def legal_moves(self):
        out = []
        for s in self.remaining():
            for (r, c) in placements(self.board, self.tray[s]):
                out.append((s, r, c))
        return out

    def over(self):
        return not any(any_fit(self.board, self.tray[s]) for s in self.remaining())

    def continue_rows(self):
        """The 3 rows with the most filled cells; ties -> lowest row index first."""
        order = sorted(range(N), key=lambda r: (-popcount(self.board[r]), r))
        return sorted(order[:3])

    def do_continue(self):
        if self.continues_used >= 1:
            return False
        rows = self.continue_rows()
        for r in rows:
            self.board[r] = 0
            for c in range(N):
                self.dew.discard(r * N + c)
        self.continues_used += 1
        self.combo = 0
        while len(self.dew) < DEWDROPS_PER_BOARD:   # top dewdrops back up to 4
            before = len(self.dew); self.respawn_dewdrop()
            if len(self.dew) == before: break
        return True

    def place(self, slot, r, c):
        pi = self.tray[slot]
        assert pi is not None and fits(self.board, pi, r, c), "illegal placement"
        p = PIECES[pi]
        for (dr, dc) in p["cells"]:
            idx = (r + dr) * N + (c + dc)
            self.board[r + dr] |= 1 << (c + dc)
        # which placed cells cover a dewdrop
        covered = set()
        for (dr, dc) in p["cells"]:
            idx = (r + dr) * N + (c + dc)
            if idx in self.dew:
                covered.add(idx)
        gained = PLACE_PER_CELL * p["size"]
        rows, cols = full_lines(self.board)
        lines = len(rows) + len(cols)
        bloom = 0; board_clear = False
        if lines:
            cleared_cells = set()
            for rr in rows:
                for cc in range(N): cleared_cells.add(rr * N + cc)
            for cc in cols:
                for rr in range(N): cleared_cells.add(rr * N + cc)
            bloom = len(cleared_cells & self.dew)
            self.combo += 1
            self.max_combo = max(self.max_combo, self.combo)
            clear_pts = LINE_POINTS * lines + multi_bonus(lines)
            gained += int(clear_pts * combo_mult(self.combo) + 0.5)   # round half up
            gained += BLOOM_POINTS * bloom                              # +25 per dewdrop kindled by this clear
            for rr in rows: self.board[rr] = 0
            for cc in cols:
                for rr in range(N): self.board[rr] &= ~(1 << cc)
            bloomed = cleared_cells & self.dew
            self.dew -= cleared_cells
            for _ in range(len(bloomed)):          # each bloomed dewdrop respawns on a fresh empty non-dewdrop cell
                self.respawn_dewdrop()
            self.lines_total += lines; self.max_lines_move = max(self.max_lines_move, lines)
            self.blooms += bloom
            if not any(self.board):
                board_clear = True; self.board_clears += 1
                gained += BOARD_CLEAR_BONUS
        else:
            self.combo = 0          # a placement that clears nothing ends the combo
        self.score += gained
        self.placements += 1
        self.tray[slot] = None
        refilled = False
        if not self.remaining():
            self.refill(); refilled = True
        return dict(piece=p["id"], gain=gained, lines=lines, rows=rows, cols=cols, combo=self.combo,
                    bloom=bloom, board_clear=board_clear, score=self.score, refilled=refilled)

    def respawn_dewdrop(self):
        empty = [r * N + c for r in range(N) for c in range(N)
                 if not ((self.board[r] >> c) & 1) and (r * N + c) not in self.dew]
        if empty:
            self.dew.add(empty[self.st.dewd.uniform(len(empty))])

    def state_key(self):
        return (tuple(self.board), tuple(self.tray), self.score, self.combo, tuple(sorted(self.dew)),
                self.st.deal.state(), self.st.swap.state(), self.st.dewd.state(), self.placements)

def new_daily(hub_day_iso):
    """hub_day_iso = the Hub day (local time minus 3 hours, date part). See hub_day_of()."""
    return Game(daily_streams(hub_day_iso), mode="daily")

def board_rows(board, dew=()):
    out = []
    for r in range(N):
        s = ""
        for c in range(N):
            f = (board[r] >> c) & 1
            d = (r * N + c) in dew
            s += ("*" if d else "#") if f else ("o" if d else ".")
        out.append(s)
    return out


# ----------------------------------------------------------------------------- Fast kernel + bots
import ctypes, subprocess
HERE = os.path.dirname(os.path.abspath(__file__))
_LIB = None

def lib():
    global _LIB
    if _LIB is None:
        so = os.path.join(HERE, "blockgame_fast.so")
        src = os.path.join(HERE, "blockgame_fast.c")
        if not os.path.exists(so) or os.path.getmtime(so) < os.path.getmtime(src):
            subprocess.check_call(["gcc", "-O2", "-shared", "-fPIC", "-o", so, src])
        L = ctypes.CDLL(so)
        n = len(PIECES)
        w = (ctypes.c_int * n)(*[p["w"] for p in PIECES]); h = (ctypes.c_int * n)(*[p["h"] for p in PIECES])
        s = (ctypes.c_int * n)(*[p["size"] for p in PIECES])
        rm = (ctypes.c_uint8 * (n * 5))(*[p["rowmasks"][k] if k < p["h"] else 0 for p in PIECES for k in range(5)])
        L.mf_init(w, h, s, rm)
        bigs = [PIDX[x] for x in ("O9", "I5_0", "I5_1", "R6_0", "R6_1")]
        L.mf_bigs((ctypes.c_int * len(bigs))(*bigs), len(bigs))
        L.mf_choose.restype = ctypes.c_int
        _LIB = L
    return _LIB

def set_weights(ws=1.0, we=0.35, wt=1.1, wh=3.0, wb=1.5):
    lib().mf_weights(ctypes.c_double(ws), ctypes.c_double(we), ctypes.c_double(wt), ctypes.c_double(wh), ctypes.c_double(wb))

def choose(g, mode):
    b = (ctypes.c_uint8 * 8)(*g.board)
    dew = [0] * 8
    for idx in g.dew:
        dew[idx // N] |= 1 << (idx % N)
    d = (ctypes.c_uint8 * 8)(*dew)
    t = (ctypes.c_int * 3)(*[(-1 if p is None else p) for p in g.tray])
    v = lib().mf_choose(b, d, t, g.combo, mode)
    if v < 0:
        return None
    return v // 100, (v // 10) % 10, v % 10

def play(g, mode, target=None, move_cap=600, allow_continue=False):
    """Play until game over (or score >= target if target given). Returns summary dict."""
    reached_at = None; score_at_over_first = None; used_continue = False
    while g.placements < move_cap:
        if target is not None and g.score >= target and reached_at is None:
            reached_at = g.placements
            break
        mv = choose(g, mode)
        if mv is None:
            if allow_continue and g.continues_used == 0:
                score_at_over_first = g.score
                g.do_continue(); used_continue = True
                if g.over():
                    break
                continue
            break
        g.place(*mv)
    if target is not None and g.score >= target and reached_at is None:
        reached_at = g.placements
    return dict(score=g.score, placements=g.placements, reached_at=reached_at, max_combo=g.max_combo,
                max_lines_move=g.max_lines_move, lines=g.lines_total, blooms=g.blooms, board_clears=g.board_clears,
                used_continue=used_continue, score_before_continue=score_at_over_first, over=g.over())

CASUAL, STRONG = 0, 1



# ----------------------------------------------------------------------------- Benchmark bots (not shipped in the game)
RANDOM = 2

def random_move(g, rng):
    """Uniform random legal placement (slot, r, c); rng is the bot's own stream, never a game stream."""
    mv = g.legal_moves()
    if not mv:
        return None
    return mv[rng.uniform(len(mv))]

def bot_rng(label):
    return Xoshiro128ss(seed_words("blockgame-bot|" + label)[0:4])

def play_bot(g, bot, rng=None, move_cap=5000):
    """Play to game over. bot = 'random' | CASUAL | STRONG. Returns summary incl. the score curve per placement."""
    curve = []
    while g.placements < move_cap:
        mv = random_move(g, rng) if bot == "random" else choose(g, bot)
        if mv is None:
            break
        g.place(*mv)
        curve.append(g.score)
    return dict(score=g.score, placements=g.placements, max_combo=g.max_combo, max_lines_move=g.max_lines_move,
                lines=g.lines_total, blooms=g.blooms, board_clears=g.board_clears, curve=curve, over=g.over())

def first_reach(curve, target):
    for i, s in enumerate(curve):
        if s >= target:
            return i + 1
    return None

def pct(xs, q):
    xs = sorted(xs)
    if not xs:
        return None
    k = (len(xs) - 1) * q
    f = int(k); c = min(f + 1, len(xs) - 1)
    return xs[f] + (xs[c] - xs[f]) * (k - f)

def dist(xs):
    return dict(n=len(xs), min=min(xs), p10=round(pct(xs, .10)), p25=round(pct(xs, .25)), median=round(statistics.median(xs)),
                p75=round(pct(xs, .75)), p90=round(pct(xs, .90)), max=max(xs), mean=round(statistics.mean(xs)))

def days_from(start, n):
    d0 = datetime.date.fromisoformat(start)
    return [(d0 + datetime.timedelta(days=i)).isoformat() for i in range(n)]

RANDOM_TRIALS = 200

def daily_benchmark(start="2026-12-18", days=30, trials=RANDOM_TRIALS, write=True):
    t0 = time.time()
    dates = days_from(start, days)
    rows = []
    for d in dates:
        cas = play_bot(new_daily(d), CASUAL)
        stg = play_bot(new_daily(d), STRONG)
        rnd = []
        for k in range(trials):
            rnd.append(play_bot(new_daily(d), "random", bot_rng("daily|%s|%d" % (d, k))))
        rows.append(dict(date=d, weekday=datetime.date.fromisoformat(d).strftime("%a"),
                         casual=cas, strong=stg,
                         random_scores=[r["score"] for r in rnd],
                         random_curves=[r["curve"] for r in rnd],
                         random_placements=[r["placements"] for r in rnd]))
    # calibration sweep
    sweep = []
    for T in range(200, 4001, 50):
        c = sum(1 for r in rows if r["casual"]["score"] >= T) / len(rows)
        s = sum(1 for r in rows if r["strong"]["score"] >= T) / len(rows)
        rr = sum(sum(1 for x in r["random_scores"] if x >= T) / trials for r in rows) / len(rows)
        days_rand_any = sum(1 for r in rows if any(x >= T for x in r["random_scores"]))
        sweep.append(dict(target=T, casual_days=round(c, 4), strong_days=round(s, 4), random_runs=round(rr, 4),
                          random_days_with_a_hit=days_rand_any))
    out = dict(start=start, days=days, random_trials_per_day=trials,
               bots=dict(random="uniform random legal placement",
                         casual="greedy: immediate score gain, light board-shape tie-break (blockgame_fast.c mode 0)",
                         strong="searches every order of the remaining tray pieces, penalises stranding a tray piece (blockgame_fast.c mode 1)"),
               rows=[dict(date=r["date"], weekday=r["weekday"],
                          casual_score=r["casual"]["score"], casual_placements=r["casual"]["placements"],
                          strong_score=r["strong"]["score"], strong_placements=r["strong"]["placements"],
                          random_score_dist=dist(r["random_scores"]),
                          casual_curve=r["casual"]["curve"], strong_curve=r["strong"]["curve"]) for r in rows],
               casual_dist=dist([r["casual"]["score"] for r in rows]),
               strong_dist=dist([r["strong"]["score"] for r in rows]),
               random_dist=dist([x for r in rows for x in r["random_scores"]]),
               sweep=sweep, tiers=tier_rates(rows, trials), secs=round(time.time() - t0, 1))
    if write:
        with open(os.path.join(HERE, "blockgame_daily_benchmark.json"), "w") as f:
            json.dump(out, f, indent=1)
    return out, rows

def score_at(curve, k):
    """Score after k placements, or the final score if the run ended earlier."""
    return curve[k - 1] if len(curve) >= k else (curve[-1] if curve else 0)

def tier_rates(rows, trials):
    """Daily tier rates per bot. 'final' = best score of the attempt (play continues past the target until no more room).
    'at_window' = score after TIER_WINDOW placements (calibration view). Also the calibration medians per window 30/35/40."""
    n = len(rows)
    out = dict(tier_scores=list(TIER_SCORES), tier_names=[TIER_NAMES[i] for i in (1, 2, 3)], window=TIER_WINDOW,
               calibration={}, rates={})
    for k in (30, 35, 40):
        out["calibration"][str(k)] = dict(
            casual_median=statistics.median(score_at(r["casual"]["curve"], k) for r in rows),
            strong_median=statistics.median(score_at(r["strong"]["curve"], k) for r in rows),
            casual_ended_before=sum(1 for r in rows if len(r["casual"]["curve"]) < k),
            strong_ended_before=sum(1 for r in rows if len(r["strong"]["curve"]) < k))
    for view in ("final", "at_window"):
        res = {}
        for b in ("random", "casual", "strong"):
            if b == "random":
                scores = [x for r in rows for x in (r["random_scores"] if view == "final" else [score_at(c, TIER_WINDOW) for c in r["random_curves"]])]
            else:
                scores = [(r[b]["score"] if view == "final" else score_at(r[b]["curve"], TIER_WINDOW)) for r in rows]
            res[b] = dict(n=len(scores), **{"tier%d" % t: round(sum(1 for x in scores if daily_tier(x) >= t) / len(scores), 4) for t in (1, 2, 3)})
            if b == "random":
                res[b]["days_with_a_hit"] = {"tier%d" % t: sum(1 for r in rows if any(daily_tier(x) >= t for x in (r["random_scores"] if view == "final" else [score_at(c, TIER_WINDOW) for c in r["random_curves"]]))) for t in (1, 2, 3)}
        out["rates"][view] = res
    # per-day tier reached (final score)
    out["per_day"] = [dict(date=r["date"], casual_score=r["casual"]["score"], casual_tier=daily_tier(r["casual"]["score"]),
                          strong_score=r["strong"]["score"], strong_tier=daily_tier(r["strong"]["score"]),
                          random_best_tier=max(daily_tier(x) for x in r["random_scores"])) for r in rows]
    return out

def endless_seed(i):
    return hashlib.sha256(("blockgame-endless-bench-%d" % i).encode()).hexdigest()[:32]

def endless_benchmark(runs=20, trials_random=5, write=True):
    t0 = time.time()
    res = {"random": [], "casual": [], "strong": []}
    per_run = []
    for i in range(runs):
        seed = endless_seed(i)
        row = dict(run=i, seed=seed)
        for name, bot in (("casual", CASUAL), ("strong", STRONG)):
            s = play_bot(Game(endless_streams(seed), mode="endless"), bot)
            res[name].append(s)
            row[name] = {k: v for k, v in s.items() if k != "curve"}
        rr = []
        for k in range(trials_random):
            s = play_bot(Game(endless_streams(seed), mode="endless"), "random", bot_rng("endless|%d|%d" % (i, k)))
            res["random"].append(s); rr.append(s["score"])
        row["random_scores"] = rr
        per_run.append(row)
    out = dict(runs=runs, random_trials_per_run=trials_random, per_run=per_run, secs=0)
    for name in res:
        out[name] = dict(score=dist([s["score"] for s in res[name]]),
                         placements=dist([s["placements"] for s in res[name]]),
                         max_combo=dist([s["max_combo"] for s in res[name]]),
                         lines=dist([s["lines"] for s in res[name]]),
                         blooms_mean=round(statistics.mean(s["blooms"] for s in res[name]), 2),
                         board_clears_mean=round(statistics.mean(s["board_clears"] for s in res[name]), 2))
    out["secs"] = round(time.time() - t0, 1)
    if write:
        with open(os.path.join(HERE, "blockgame_endless_benchmark.json"), "w") as f:
            json.dump(out, f, indent=1)
    return out



# ----------------------------------------------------------------------------- Self-test
def _expect(cond, msg, fails):
    if not cond:
        fails.append(msg)

def _blank_game(date="2026-12-18"):
    g = new_daily(date)
    g.board = [0] * N
    g.dew = set()
    g.score = 0; g.combo = 0
    return g

def _put(g, slot, pid):
    g.tray[slot] = PIDX[pid]

def selftest(verbose=True):
    fails = []; checks = 0
    def ok(cond, msg):
        nonlocal checks
        checks += 1
        _expect(cond, msg, fails)

    # pieces
    ok(len(PIECES) == 53, "53 piece orientations")
    ok(TOTAL_W == 211, "total weight 211")
    ok(len(set(p["id"] for p in PIECES)) == 53, "unique piece ids")
    ok(all(p["cells"] == _norm(p["cells"]) for p in PIECES), "pieces normalised")
    ok(len(set(p["cells"] for p in PIECES)) == 53, "no duplicate shapes")

    # PRNG: same as Ember. xoshiro128** reference: seed state [1,2,3,4]
    x = Xoshiro128ss([1, 2, 3, 4])
    ok([x.next_u32() for _ in range(3)] == [11520, 0, 5927040], "xoshiro128** reference outputs for state [1,2,3,4]")
    ok(seed_words("abc") == [int.from_bytes(hashlib.sha256(b"abc").digest()[i:i+4], "little") for i in range(0, 32, 4)], "seed words little-endian")

    # determinism of a daily
    a = new_daily("2026-12-18"); b = new_daily("2026-12-18")
    ok(a.tray == b.tray and a.dew == b.dew, "same Hub day = same tray and dewdrops")
    ok(len(a.dew) == 4, "4 starting dewdrops")
    quads = sorted((i // N // 4, i % N // 4) for i in a.dew)
    ok(quads == [(0, 0), (0, 1), (1, 0), (1, 1)], "one starting dewdrop per 4x4 quadrant")
    ok(new_daily("2026-12-19").tray != a.tray or new_daily("2026-12-19").dew != a.dew, "different Hub day differs")

    # placement scoring: no clear = 1 per cell
    g = _blank_game(); _put(g, 0, "O4")
    r = g.place(0, 3, 3)
    ok(r["gain"] == 4 and g.score == 4 and r["lines"] == 0, "placement scores 1 per cell")
    ok(g.tray[0] is None, "placed slot empties")

    # illegal placement rejected
    try:
        g.place(1, 3, 3); ok(False, "overlap must be illegal")
    except AssertionError:
        ok(True, "")
    try:
        g.place(1, 0, 7) if PIECES[g.tray[1]]["w"] > 1 else g.place(1, 7, 8)
        ok(False, "out of bounds must be illegal")
    except (AssertionError, IndexError):
        ok(True, "")

    # single line clear, combo 1: 10 points
    g = _blank_game(); g.board[0] = 0b01111111; _put(g, 0, "O1")
    r = g.place(0, 0, 7)
    ok(r["lines"] == 1 and r["board_clear"] and r["gain"] == 1 + 10 + 300, "1 line that empties the board = 1 + 10 + 300")
    # single line clear without board clear
    g = _blank_game(); g.board[0] = 0b01111111; g.board[5] = 0b00000001; _put(g, 0, "O1")
    r = g.place(0, 0, 7)
    ok(r["lines"] == 1 and r["gain"] == 11 and r["combo"] == 1 and not r["board_clear"], "1 line at combo 1 = 11 incl. placement")

    # combo: second consecutive clearing placement gets x1.5
    g.board[1] = 0b01111111; _put(g, 1, "O1")
    r = g.place(1, 1, 7)
    ok(r["lines"] == 1 and r["combo"] == 2 and r["gain"] == 1 + 15, "combo 2 = x1.5 -> 1 + 15")
    # non-clearing placement resets combo
    _put(g, 2, "O1")
    r = g.place(2, 6, 6)
    ok(r["combo"] == 0 and g.combo == 0 and r["gain"] == 1, "non-clearing placement resets combo")

    # multi-line: row + column in one placement
    g = _blank_game()
    for rr in range(1, 8): g.board[rr] |= 1 << 0          # column 0 filled except row 0
    g.board[0] = 0b11111110                                  # row 0 filled except col 0
    g.board[4] |= 1 << 6
    _put(g, 0, "O1")
    r = g.place(0, 0, 0)
    ok(r["lines"] == 2 and r["rows"] == [0] and r["cols"] == [0], "row + column counted as 2 lines")
    ok(r["gain"] == 1 + (20 + 20), "2 lines at combo 1 = 1 + 40")

    # half-up rounding: combo 2, 3 lines -> clear_pts 30 + 60 = 90, x1.5 = 135
    ok(int(90 * 1.5 + 0.5) == 135, "rounding sanity")
    g = _blank_game(); g.combo = 1
    g.board[0] = 0b11111110; g.board[1] = 0b11111110
    for rr in range(1, 8): g.board[rr] |= 1 << 0
    g.board[6] |= 1 << 7
    _put(g, 0, "O1")
    r = g.place(0, 0, 0)   # completes row 0, row 1 and column 0 = 3 lines, combo 2
    ok(r["lines"] == 3 and r["combo"] == 2 and r["gain"] == 1 + 135, "3 lines at combo 2 = 1 + 135")

    # combo multiplier caps at 4.0 from combo 7
    ok(combo_mult(7) == 4.0 and combo_mult(12) == 4.0 and combo_mult(0) == 1.0, "combo multiplier caps at x4")

    # dewdrop bloom: +25, dewdrop respawns elsewhere
    g = _blank_game(); g.board[0] = 0b01111111; g.board[5] = 0b00000001; g.dew = {0}
    _put(g, 0, "O1")
    before_state = g.st.dewd.state()
    r = g.place(0, 0, 7)
    ok(r["bloom"] == 1 and r["gain"] == 1 + 10 + 25, "kindled dewdrop adds 25")
    ok(len(g.dew) == 1 and 0 not in g.dew and g.st.dewd.state() != before_state, "kindled dewdrop respawns from the dewdrop stream")
    # covering a dewdrop without clearing keeps it (shown as covered) and scores nothing extra
    g = _blank_game(); g.dew = {0}; _put(g, 0, "O1")
    r = g.place(0, 0, 0)
    ok(r["gain"] == 1 and 0 in g.dew and r["bloom"] == 0, "covered dewdrop waits until its line clears")

    # board clear bonus +300
    g = _blank_game(); g.board[3] = 0b01111111; _put(g, 0, "O1")
    r = g.place(0, 3, 7)
    ok(r["board_clear"] and r["gain"] == 1 + 10 + 300, "clearing the whole board adds 300")

    # tray refill only when all 3 slots are used; refill is 3 fresh picks
    g = new_daily("2026-12-20")
    t0 = list(g.tray)
    mv = g.legal_moves()[0]; g.place(*mv)
    ok(g.tray_no == 1 and sum(p is None for p in g.tray) == 1, "no refill while a tray piece remains")
    for _ in range(2):
        mv = g.legal_moves()[0]; g.place(*mv)
    ok(g.tray_no == 2 and all(p is not None for p in g.tray), "refill after the 3rd placement")

    # game over: no remaining tray piece fits
    g = _blank_game(); g.board = [0xFF] * N
    for rr in range(N): g.board[rr] &= ~(1 << rr)   # diagonal holes: only O1 fits, and only on the diagonal
    g.board = [0xFF] * N
    g.tray = [PIDX["O4"], PIDX["I3_0"], None]
    ok(g.over(), "game over when no remaining piece fits")
    g.board[2] = 0xFF & ~0b111   # three empty cells in a row: I3_0 fits
    ok(not g.over(), "not over while a remaining piece fits")

    # swap: replaces one slot from the swap stream, deterministic
    g1 = new_daily("2026-12-22"); g2 = new_daily("2026-12-22")
    s1 = g1.swap(1); s2 = g2.swap(1)
    ok(s1 == s2 and g1.tray[1] == s1 and g1.swaps_used == 1, "swap deterministic from the swap stream")
    ok(g1.swap(0) is not None and g1.swaps_used == 2, "swap allowed again (no per-run cap in engine)")
    g1.tray[2] = None
    ok(g1.swap(2) is None, "cannot swap an empty slot")

    # continue: clears the 3 fullest rows, ties lowest index, once per run, combo reset, dewdrops topped to 4
    g = _blank_game()
    g.board = [0b1111, 0b111111, 0b11, 0b111111, 0, 0b11111111, 0b1, 0]
    g.dew = {5 * 8 + 2, 1 * 8 + 0}
    g.combo = 3
    rows = g.continue_rows()
    ok(rows == [1, 3, 5], "continue rows = 3 fullest, ties -> lowest index")
    ok(g.do_continue() and all(g.board[r] == 0 for r in rows) and g.combo == 0, "continue clears those rows and resets combo")
    ok(len(g.dew) == 4, "continue tops dewdrops back up to 4")
    ok(not g.do_continue() and g.continues_used == 1, "only one continue per run")

    # hub day and grace
    dt = datetime.datetime
    ok(hub_day_of(dt(2026, 12, 25, 2, 59)) == "2026-12-24", "02:59 belongs to previous Hub day")
    ok(hub_day_of(dt(2026, 12, 25, 3, 0)) == "2026-12-25", "03:00 starts the new Hub day")
    ok(hub_day_of(dt(2027, 1, 1, 1, 0)) == "2026-12-31", "year boundary")
    c = daily_credit(dt(2026, 12, 24, 22, 0), dt(2026, 12, 25, 2, 59))
    ok(c["credited"] and c["hub_day"] == "2026-12-24", "finish before 03:00 credited")
    c = daily_credit(dt(2026, 12, 24, 22, 0), dt(2026, 12, 25, 3, 30))
    ok(c["credited"] and c["reason"] == "grace_0330", "finish at 03:30 credited by grace")
    c = daily_credit(dt(2026, 12, 24, 22, 0), dt(2026, 12, 25, 3, 30, 1))
    ok(not c["credited"], "finish after 03:30 is practice")
    c = daily_credit(dt(2026, 12, 25, 3, 5), dt(2026, 12, 25, 3, 20))
    ok(c["credited"] and c["hub_day"] == "2026-12-25", "board opened after 03:00 belongs to the new Hub day")

    # daily tiers
    ok([daily_tier(x) for x in (0, 199, 200, 479, 480, 659, 660, 5000)] == [0, 0, 1, 1, 2, 2, 3, 3], "daily tier thresholds 200 / 480 / 660")
    ok([daily_coins_earned(t) for t in (0, 1, 2, 3)] == [0, 10, 13, 18], "daily coins by best tier 0 / 10 / 13 / 18")
    ok(daily_coin_award(0, 1, True, 0) == 10, "tier 1 pays 10")
    ok(daily_coin_award(1, 3, True, 10) == 8, "tier 1 -> tier 3 pays +3 and +5")
    ok(daily_coin_award(2, 2, True, 13) == 0, "same tier again pays nothing")
    ok(daily_coin_award(1, 2, True, 28) == 2, "chase coins clipped by the shared 30 cap")
    ok(daily_coin_award(0, 3, True, 30) == 0, "cap reached: no coins")
    ok(daily_coin_award(0, 3, False, 0) == 0, "practice (after grace) pays nothing")

    # bot replay determinism
    g = new_daily("2026-12-24"); s1 = play_bot(g, CASUAL)
    g = new_daily("2026-12-24"); s2 = play_bot(g, CASUAL)
    ok(s1["score"] == s2["score"] and s1["curve"] == s2["curve"], "casual bot deterministic")

    if verbose:
        print("selftest: %d checks, %d failed" % (checks, len(fails)))
        for f in fails:
            print("  FAIL:", f)
        print("SELFTEST", "PASS" if not fails else "FAIL")
    return not fails


# ----------------------------------------------------------------------------- Test vectors
def _streams_dump(streams):
    out = {}
    for name in ("deal", "swap", "dewd"):
        rng = Xoshiro128ss(getattr(streams, name).state())
        out[{"dewd": "dewdrop"}.get(name, name)] = dict(initial_state=rng.state(), first8_u32=[rng.next_u32() for _ in range(8)])
    return out

def _deal_sequence(streams_factory, trays=6):
    st = streams_factory()
    return [[PIECES[weighted_pick(st.deal)]["id"] for _ in range(3)] for _ in range(trays)]

def _trace(game_factory, bot, max_moves=5000):
    g = game_factory()
    start = dict(board=board_rows(g.board, g.dew), tray=[PIECES[p]["id"] for p in g.tray], dewdrops=sorted(g.dew))
    steps = []
    while len(steps) < max_moves:
        mv = choose(g, bot)
        if mv is None:
            break
        slot, r, c = mv
        res = g.place(slot, r, c)
        steps.append(dict(slot=slot, piece=res["piece"], row=r, col=c, gain=res["gain"], lines=res["lines"],
                          rows_cleared=res["rows"], cols_cleared=res["cols"], combo=res["combo"], bloom=res["bloom"],
                          board_clear=res["board_clear"], score=res["score"], refilled=res["refilled"],
                          tray_after=[PIECES[p]["id"] if p is not None else None for p in g.tray],
                          board_after=board_rows(g.board, g.dew)))
    return dict(start=start, moves=steps, final_score=g.score, game_over=g.over(),
                rng_after=dict(deal=g.st.deal.state(), swap=g.st.swap.state(), dewdrop=g.st.dewd.state()))

def _scripted_swap_continue(date):
    """Endless-only features on a Daily seed, for port checks: swap slot 0 twice, play casual to game over, continue, play on."""
    g = new_daily(date)
    swaps = []
    for _ in range(2):
        swaps.append(PIECES[g.swap(0)]["id"])
    tray_after_swaps = [PIECES[p]["id"] for p in g.tray]
    play_bot(g, CASUAL)
    before = dict(score=g.score, board=board_rows(g.board, g.dew), tray=[PIECES[p]["id"] if p is not None else None for p in g.tray])
    rows = g.continue_rows()
    g.do_continue()
    after = dict(board=board_rows(g.board, g.dew), dewdrops=sorted(g.dew), over=g.over())
    play_bot(g, CASUAL)
    return dict(date=date, swapped_in=swaps, tray_after_swaps=tray_after_swaps, at_first_game_over=before,
                continue_rows_cleared=rows, after_continue=after, final_score=g.score, placements=g.placements)

def scoring_cases():
    """Hand-built boards: set board/dewdrop/combo/tray, place, compare the result. Rows are 8-bit masks, bit c = column c."""
    out = []
    def case(name, board, dew, combo, pid, r, c, setup_tray_slot=0):
        g = _blank_game()
        g.board = list(board); g.dew = set(dew); g.combo = combo
        _put(g, setup_tray_slot, pid)
        res = g.place(setup_tray_slot, r, c)
        out.append(dict(name=name, board_before=list(board), dewdrops_before=sorted(dew), combo_before=combo,
                        piece=pid, row=r, col=c, gain=res["gain"], lines=res["lines"], rows_cleared=res["rows"],
                        cols_cleared=res["cols"], combo_after=res["combo"], bloom=res["bloom"],
                        board_clear=res["board_clear"], board_after=list(g.board), dewdrops_after=sorted(g.dew)))
    case("place only, O4", [0]*8, [], 0, "O4", 3, 3)
    case("1 line, combo 1", [0b01111111, 0, 0, 0, 0, 0b00000001, 0, 0], [], 0, "O1", 0, 7)
    case("1 line, combo 2 (x1.5)", [0b01111111, 0, 0, 0, 0, 0b00000001, 0, 0], [], 1, "O1", 0, 7)
    case("1 line, combo 7 (x4 cap)", [0b01111111, 0, 0, 0, 0, 0b00000001, 0, 0], [], 6, "O1", 0, 7)
    b = [0b11111110] + [1] * 7; b[4] |= 1 << 6
    case("row + column = 2 lines", b, [], 0, "O1", 0, 0)
    b = [0b11111110, 0b11111111] + [1] * 6; b[6] |= 1 << 7
    case("2 rows + column = 3 lines, combo 2", b, [], 1, "O1", 0, 0)
    case("dewdrop kindled, +25", [0b01111111, 0, 0, 0, 0, 0b00000001, 0, 0], [0], 0, "O1", 0, 7)
    case("dewdrop covered, not cleared", [0]*8, [0], 0, "O1", 0, 0)
    case("board clear, +300", [0, 0, 0, 0b01111111, 0, 0, 0, 0], [], 0, "O1", 3, 7)
    case("non-clearing placement resets combo", [0b00000011, 0, 0, 0, 0, 0, 0, 0], [], 3, "O1", 6, 6)
    return out


def daily_tier_vectors():
    cases = []
    for x in (0, 199, 200, 201, 479, 480, 481, 659, 660, 661, 3613):
        t = daily_tier(x)
        cases.append(dict(score=x, tier=t, flame_stage=TIER_NAMES[t], coins_earned_total=daily_coins_earned(t)))
    awards = []
    for prev, new, credited, already in [(0, 1, True, 0), (0, 2, True, 0), (0, 3, True, 0), (1, 2, True, 10),
                                         (1, 3, True, 10), (2, 3, True, 13), (2, 2, True, 13), (3, 3, True, 18),
                                         (1, 3, True, 25), (0, 1, True, 20), (0, 3, True, 30), (0, 3, False, 0),
                                         (1, 2, False, 10)]:
        awards.append(dict(prev_best_tier=prev, new_best_tier=new, credited=credited,
                           hub_coins_already_today=already, coins_awarded=daily_coin_award(prev, new, credited, already)))
    per_day = []
    for d in days_from("2026-12-18", 30):
        c = play_bot(new_daily(d), CASUAL)
        t = daily_tier(c["score"])
        per_day.append(dict(hub_day=d, casual_final_score=c["score"], tier=t, flame_stage=TIER_NAMES[t]))
    return dict(tier_scores=list(TIER_SCORES), tier_names=[TIER_NAMES[i] for i in (1, 2, 3)],
                calibration_window_placements=TIER_WINDOW, fixed_every_hub_day=True,
                coins=dict(tier1=DAILY_CLEAR_COINS, tier2_chase=CHASE_COINS[2], tier3_chase=CHASE_COINS[3], hub_daily_cap=HUB_DAILY_COIN_CAP),
                score_cases=cases, coin_award_cases=awards, casual_bot_tier_by_day=per_day)

def write_vectors():
    dates = ["2026-12-18", "2026-12-24", "2027-01-01"]
    doc = dict(
        game_id=GAME_ID, engine_version="blockgame-v1", spec="/workspace/hub-v1-specs/blockgame.md",
        board_encoding={".": "empty", "#": "filled", "o": "dewdrop marker on empty cell", "*": "filled cell covering a dewdrop"},
        scoring=dict(place_per_cell=PLACE_PER_CELL, line_points=LINE_POINTS,
                     multi_bonus={str(k): v for k, v in MULTI_BONUS.items()}, multi_bonus_6plus=MULTI_BONUS_6PLUS,
                     combo_step=COMBO_STEP, combo_max_mult=COMBO_MAX_MULT, bloom_points=BLOOM_POINTS,
                     board_clear_bonus=BOARD_CLEAR_BONUS, rounding="floor(x + 0.5) on clear_pts * combo_mult"),
        pieces=[dict(index=i, id=p["id"], family=p["family"], w=p["w"], h=p["h"], size=p["size"], weight=p["weight"],
                     cells=[list(rc) for rc in p["cells"]]) for i, p in enumerate(PIECES)],
        total_weight=TOTAL_W,
        daily=[], endless=[], hub_day=[], swap_continue=[])
    for d in dates:
        key = d + SALT
        doc["daily"].append(dict(
            hub_day=d, seed_key=key,
            stream_keys=dict(deal=key + "|deal", swap=key + "|swap", dewdrop=key + "|dewdrop"),
            sha256_words_le=dict(deal=seed_words(key + "|deal"), swap=seed_words(key + "|swap"), dewdrop=seed_words(key + "|dewdrop")),
            streams=_streams_dump(daily_streams(d)),
            first6_trays=_deal_sequence(lambda: daily_streams(d)),
            swap_stream_first6=[PIECES[p]["id"] for p in [weighted_pick(daily_streams(d).swap) for _ in range(1)]] and
                               (lambda st: [PIECES[weighted_pick(st.swap)]["id"] for _ in range(6)])(daily_streams(d)),
            casual_trace=_trace(lambda: new_daily(d), CASUAL),
            strong_trace=_trace(lambda: new_daily(d), STRONG)))
    for i in range(2):
        seed = endless_seed(i)
        key = seed + GAME_ID + "-endless-v1"
        doc["endless"].append(dict(
            run_seed=seed, seed_key=key,
            sha256_words_le=dict(deal=seed_words(key + "|deal"), swap=seed_words(key + "|swap"), dewdrop=seed_words(key + "|dewdrop")),
            streams=_streams_dump(endless_streams(seed)),
            first6_trays=_deal_sequence(lambda: endless_streams(seed)),
            casual_trace=_trace(lambda: Game(endless_streams(seed), mode="endless"), CASUAL)))
    dt = datetime.datetime
    for s, e in [((2026, 12, 25, 2, 59), None), ((2026, 12, 25, 3, 0), None), ((2026, 12, 26, 0, 30), None),
                 ((2027, 1, 1, 1, 0), None)]:
        doc["hub_day"].append(dict(local=dt(*s).isoformat(), hub_day=hub_day_of(dt(*s))))
    for st, fi in [((2026, 12, 24, 21, 0), (2026, 12, 25, 2, 59, 59)), ((2026, 12, 24, 21, 0), (2026, 12, 25, 3, 0, 0)),
                   ((2026, 12, 24, 21, 0), (2026, 12, 25, 3, 30, 0)), ((2026, 12, 24, 21, 0), (2026, 12, 25, 3, 30, 1)),
                   ((2026, 12, 25, 3, 10), (2026, 12, 25, 4, 0))]:
        c = daily_credit(dt(*st), dt(*fi))
        doc["hub_day"].append(dict(started_at=dt(*st).isoformat(), finished_at=dt(*fi).isoformat(), **c))
    doc["swap_continue"].append(_scripted_swap_continue("2026-12-24"))
    doc["daily_tiers"] = daily_tier_vectors()
    doc["scoring_cases"] = scoring_cases()
    path = os.path.join(HERE, "blockgame_test_vectors.json")
    with open(path, "w") as f:
        json.dump(doc, f, indent=1)
    return path


def _main(argv):
    cmd = argv[1] if len(argv) > 1 else "all"
    rc = 0
    if cmd in ("selftest", "all"):
        rc = 0 if selftest() else 1
    if cmd in ("daily", "all"):
        start = argv[2] if len(argv) > 2 and cmd == "daily" else "2026-12-18"
        days = int(argv[3]) if len(argv) > 3 and cmd == "daily" else 30
        out, rows = daily_benchmark(start, days)
        print("daily benchmark %s +%d days, random trials/day %d, %.1fs" % (start, days, out["random_trials_per_day"], out["secs"]))
        for r in out["rows"]:
            print("  %s %s casual %5d  strong %5d  random median %4d max %4d" % (r["date"], r["weekday"], r["casual_score"],
                  r["strong_score"], r["random_score_dist"]["median"], r["random_score_dist"]["max"]))
        print("  casual", out["casual_dist"]); print("  strong", out["strong_dist"]); print("  random", out["random_dist"])
        for s in out["sweep"]:
            if s["target"] % 50 == 0 and s["target"] <= 1000:
                print("  target %4d  casual %5.1f%%  strong %5.1f%%  random runs %5.2f%%  random days with a hit %d" % (
                    s["target"], 100 * s["casual_days"], 100 * s["strong_days"], 100 * s["random_runs"], s["random_days_with_a_hit"]))
        tr = out["tiers"]
        print("  tiers %s (%s), calibration window %d placements" % (tr["tier_scores"], " / ".join(tr["tier_names"]), tr["window"]))
        for k, v in tr["calibration"].items():
            print("    window %s: casual median %s, strong median %s" % (k, v["casual_median"], v["strong_median"]))
        for view, res in tr["rates"].items():
            for b, v in res.items():
                print("    %-9s %-6s tier1 %5.1f%%  tier2 %5.1f%%  tier3 %5.1f%%" % (view, b, 100 * v["tier1"], 100 * v["tier2"], 100 * v["tier3"]))
    if cmd in ("endless", "all"):
        runs = int(argv[2]) if len(argv) > 2 and cmd == "endless" else 20
        out = endless_benchmark(runs)
        print("endless benchmark, %d seeds, %.1fs" % (runs, out["secs"]))
        for n in ("random", "casual", "strong"):
            print("  %-6s score %s | placements median %d" % (n, out[n]["score"], out[n]["placements"]["median"]))
    if cmd in ("vectors", "all"):
        print("vectors written:", write_vectors())
    return rc

if __name__ == "__main__":
    sys.exit(_main(sys.argv))
