"""Daily Trio + Quorum: generators, human-logic solvers, validators, graders (v1).
Spec: /workspace/puzzle-design-docs/*.md  (Cipher, Dec 2026)"""
import random, itertools, os, time, math
from itertools import product, combinations
import numpy as np

# =====================================================================
# STAINED
# =====================================================================
ST_TIERS = {  # size, colours, rule set, T2 limit, min clue density kept, rounds band
 "mon": dict(n=4, k=3, rules="T1", t2=0, floor=0.55, rmin=1, rmax=3),
 "tue": dict(n=5, k=3, rules="T1", t2=0, floor=0.50, rmin=2, rmax=4),
 "wed": dict(n=5, k=3, rules="T1", t2=0, floor=0.0,  rmin=3, rmax=6),
 "thu": dict(n=5, k=4, rules="T1", t2=0, floor=0.0,  rmin=3, rmax=8),
 "fri": dict(n=6, k=3, rules="T1", t2=0, floor=0.0,  rmin=3, rmax=8),
 "sat": dict(n=6, k=4, rules="T1", t2=0, floor=0.0,  rmin=4, rmax=10),
 "sun": dict(n=6, k=4, rules="T1", t2=0, floor=0.0,  rmin=5, rmax=12),
}
# NOTE: a 7x7 Panes 'large' variant was measured and rejected (see p1-panes.md section 5): 7x7/k3 generates in 2.3 s mean (9.8 s max)
# and 7x7/k4 scores only +0.8 over Sunday, so it is longer, not harder.
def st_cells_of(rows, cols, i, j):
    return [(a, b) for a in (i-1, i) for b in (j-1, j) if 0 <= a < rows and 0 <= b < cols]

class Stained:
    def __init__(s, rows, cols, k, clues):
        s.rows, s.cols, s.k = rows, cols, k
        s.clues = {v: frozenset(c) for v, c in clues.items()}
        s.cells = [(r, c) for r in range(rows) for c in range(cols)]
        s.vc = {v: st_cells_of(rows, cols, *v) for v in s.clues}
    def gac(s, dom):
        """T1: per-joint generalised arc consistency, applied in synchronous waves.
        rounds = number of waves that changed something. Returns (ok, rounds)."""
        rounds = 0
        while True:
            snap = {x: set(d) for x, d in dom.items()}; changed = False
            for v, need in s.clues.items():
                cs = s.vc[v]
                sup = {x: set() for x in cs}
                for t in product(*[sorted(snap[x]) for x in cs]):
                    if set(t) == need:
                        for x, c in zip(cs, t): sup[x].add(c)
                for x in cs:
                    nd = dom[x] & sup[x]
                    if nd != dom[x]:
                        dom[x] = nd; changed = True
                        if not nd: return False, rounds + 1
            if not changed: return True, rounds
            rounds += 1
    def solve_human(s, rules="T1", t2limit=0, dom=None):
        dom = dom or {x: set(range(s.k)) for x in s.cells}
        ok, r1 = s.gac(dom); t2 = 0
        if not ok: return dict(solved=False, contradiction=True, rounds=r1, t2=0, dom=dom)
        while not all(len(d) == 1 for d in dom.values()):
            if rules != "T2" or t2 >= t2limit: break
            prog = False
            for x in s.cells:
                if len(dom[x]) < 2: continue
                for col in sorted(dom[x]):
                    trial = {y: set(d) for y, d in dom.items()}; trial[x] = {col}
                    if not s.gac(trial)[0]:
                        dom[x].discard(col); prog = True; break
                if prog: break
            if not prog: break
            t2 += 1
            ok, rr = s.gac(dom); r1 += rr
            if not ok: return dict(solved=False, contradiction=True, rounds=r1, t2=t2, dom=dom)
        solved = all(len(d) == 1 for d in dom.values())
        return dict(solved=solved, contradiction=False, rounds=r1, t2=t2, dom=dom)
    def count(s, cap=2):
        """Exhaustive backtracking count (independent of GAC)."""
        touch = {x: [] for x in s.cells}
        for v in s.clues:
            for x in s.vc[v]: touch[x].append(v)
        g = {}; n = [0]
        def ok(v):
            cs = s.vc[v]; got = {g[x] for x in cs if x in g}
            if not got <= s.clues[v]: return False
            rem = sum(1 for x in cs if x not in g)
            return len(s.clues[v] - got) <= rem
        def rec(i):
            if n[0] >= cap: return
            if i == len(s.cells): n[0] += 1; return
            x = s.cells[i]
            for c in range(s.k):
                g[x] = c
                if all(ok(v) for v in touch[x]): rec(i + 1)
                del g[x]
        rec(0); return n[0]
def st_grade(rows, cols, nclues, res):
    joints = (rows + 1) * (cols + 1)
    dens = nclues / joints
    return dict(rounds=res["rounds"], t2=res["t2"], density=round(dens, 2),
                score=res["rounds"] + 4 * res["t2"] + round(10 * (1 - dens)))
def st_generate(tier, seed, attempts=40):
    p = ST_TIERS[tier]; rng = random.Random(seed); n, k = p["n"], p["k"]
    for a in range(attempts):
        sol = {(r, c): rng.randrange(k) for r in range(n) for c in range(n)}
        if len(set(sol.values())) < k: continue
        allc = {(i, j): frozenset(sol[x] for x in st_cells_of(n, n, i, j)) for i in range(n + 1) for j in range(n + 1)}
        clues = dict(allc); order = list(allc); rng.shuffle(order)
        floor = math.ceil(p["floor"] * len(allc))
        for v in order:
            if len(clues) <= floor: break
            t = {u: c for u, c in clues.items() if u != v}
            if Stained(n, n, k, t).solve_human(p["rules"], p["t2"])["solved"]: clues = t
        P = Stained(n, n, k, clues); res = P.solve_human(p["rules"], p["t2"])
        if not res["solved"]: continue          # full clue set ambiguous for humans -> new colouring
        if p["rules"] == "T2" and res["t2"] == 0: continue  # T2 boards must use a trial step
        if p["rmin"] <= res["rounds"] <= p["rmax"]:
            return dict(n=n, k=k, clues=clues, sol=sol, grade=st_grade(n, n, len(clues), res), attempts=a + 1)
    return None   # out-of-band boards are never returned; caller re-seeds (seed+1 ... max 20)
def st_validate(board, tier):
    p = ST_TIERS[tier]; n = board["n"]
    P = Stained(n, n, board["k"], board["clues"])
    cnt = P.count(2); res = P.solve_human(p["rules"], p["t2"])
    return dict(unique=cnt == 1, noguess=res["solved"], grade=st_grade(n, n, len(board["clues"]), res),
                in_band=p["rmin"] <= res["rounds"] <= p["rmax"])

# =====================================================================
# RIPPLE
# =====================================================================
RP_TIERS = {   # mobile-capped daily ladder (max 7x7). minL/minBent/minUnk1 are the difficulty dials besides K.
 # minUnk1 = minimum number of cells still open after the FIRST deduction wave (search width the player must hold in mind)
 "mon": dict(n=5, K=2, rules="T1", t2=0, minL=4,  minBent=1, minUnk1=0, rmin=1, rmax=3),
 "tue": dict(n=6, K=3, rules="T1", t2=0, minL=5,  minBent=1, minUnk1=4, rmin=1, rmax=3),
 "wed": dict(n=6, K=3, rules="T1", t2=0, minL=6,  minBent=2, minUnk1=5, rmin=1, rmax=4),
 "thu": dict(n=7, K=3, rules="T1", t2=0, minL=7,  minBent=2, minUnk1=6, rmin=1, rmax=4),
 "fri": dict(n=7, K=4, rules="T1", t2=0, minL=8,  minBent=3, minUnk1=7, rmin=1, rmax=5),
 "sat": dict(n=7, K=5, rules="T1", t2=0, minL=7,  minBent=3, minUnk1=11, rmin=2, rmax=7),
 "sun": dict(n=7, K=5, rules="T2", t2=3, minL=7,  minBent=4, minUnk1=6, rmin=2, rmax=8),
 # member 'large' variants (Unlimited only; need a board width of at least 404 px = tablet or desktop)
 "lg1": dict(n=8, K=4, rules="T1", t2=0, minL=9,  minBent=3, minUnk1=9,  rmin=1, rmax=6),
 "lg2": dict(n=8, K=5, rules="T1", t2=0, minL=9,  minBent=3, minUnk1=14, rmin=2, rmax=8),
 "lg3": dict(n=8, K=5, rules="T2", t2=3, minL=10, minBent=4, minUnk1=13, rmin=2, rmax=8),
}
UNK, WR, EMP = 0, 1, 2
def md(a, b): return abs(a[0]-b[0]) + abs(a[1]-b[1])   # (kept for reference; v2 uses geodesic distance)
def rp_bfs(n, lanterns, src):
    """Geodesic distance from lantern `src` to every free cell. Lantern cells are solid:
    paths start at src, move orthogonally, and may never enter any lantern cell."""
    from collections import deque
    dist = {}; q = deque()
    r, c = src
    for y in ((r-1, c), (r+1, c), (r, c-1), (r, c+1)):
        if 0 <= y[0] < n and 0 <= y[1] < n and y not in lanterns and y not in dist:
            dist[y] = 1; q.append(y)
    while q:
        x = q.popleft()
        for y in ((x[0]-1, x[1]), (x[0]+1, x[1]), (x[0], x[1]-1), (x[0], x[1]+1)):
            if 0 <= y[0] < n and 0 <= y[1] < n and y not in lanterns and y not in dist:
                dist[y] = dist[x] + 1; q.append(y)
    return dist
def rp_geometry_ok(n, lanterns):
    """Board legality: free cells form ONE orthogonally connected region and every lantern
    touches at least one free cell, so every lantern can reach every free cell."""
    free = [(r, c) for r in range(n) for c in range(n) if (r, c) not in lanterns]
    if not free: return False
    seen = {free[0]}; st = [free[0]]
    while st:
        x = st.pop()
        for y in ((x[0]-1, x[1]), (x[0]+1, x[1]), (x[0], x[1]-1), (x[0], x[1]+1)):
            if 0 <= y[0] < n and 0 <= y[1] < n and y not in lanterns and y not in seen:
                seen.add(y); st.append(y)
    if len(seen) != len(free): return False
    for (r, c) in lanterns:
        if not any(0 <= y[0] < n and 0 <= y[1] < n and y not in lanterns
                   for y in ((r-1, c), (r+1, c), (r, c-1), (r, c+1))): return False
    return True
def rp_bent(L, W):
    """Number of clues whose value differs from plain (unblocked) Manhattan distance."""
    return sum(1 for x, d in L.items() if d != min(md(x, w) for w in W))
def rp_clues(n, lantern_cells, W):
    L = set(lantern_cells); out = {}
    for x in L:
        d = rp_bfs(n, L, x); out[x] = min(d[w] for w in W)
    return out
class Ripple:
    """P2 'Lanterns' (v2 rule): clue = shortest orthogonal path length from the lantern to the
    nearest wraith, where paths may not pass through any lantern cell."""
    def __init__(s, n, K, lanterns):
        s.n, s.K, s.L = n, K, dict(lanterns)
        s.cells = [(r, c) for r in range(n) for c in range(n) if (r, c) not in s.L]
        s.legal = rp_geometry_ok(n, s.L)
        s.D = {x: rp_bfs(n, s.L, x) for x in s.L}
        s.ring = {x: [y for y in s.cells if s.D[x].get(y) == d] for x, d in s.L.items()}
        s.dead = {x: [y for y in s.cells if s.D[x].get(y, 10**6) < d] for x, d in s.L.items()}
    def t1(s, st):
        """T1 rules, synchronous waves: R1 dead zone (geodesic distance < d => empty),
        R2 single-candidate ring, R3 count completion. Returns (ok, rounds)."""
        rounds = 0
        while True:
            snap = dict(st); upd = {}
            for x in s.L:
                for y in s.dead[x]:
                    if snap[y] == WR: return False, rounds + 1
                    if snap[y] == UNK: upd[y] = EMP
            for x in s.L:
                ring = s.ring[x]
                if any(snap[y] == WR for y in ring): continue
                u = [y for y in ring if snap[y] == UNK and upd.get(y) != EMP]
                if not u: return False, rounds + 1
                if len(u) == 1: upd[u[0]] = WR
            w = sum(1 for y in s.cells if snap[y] == WR); u = [y for y in s.cells if snap[y] == UNK]
            if w > s.K or w + len(u) < s.K: return False, rounds + 1
            if u and w == s.K:
                for y in u: upd.setdefault(y, EMP)
            elif u and w + len(u) == s.K:
                for y in u: upd.setdefault(y, WR)
            ch = False
            for y, v in upd.items():
                if st[y] == UNK: st[y] = v; ch = True
            if not ch: return True, rounds
            rounds += 1
            if rounds == 1: s._unk1 = sum(1 for y in s.cells if st[y] == UNK)   # open cells after the first wave
    def solve_human(s, rules="T1", t2limit=0, st=None):
        if not s.legal: return dict(solved=False, rounds=0, t2=0, st={})
        st = st or {y: UNK for y in s.cells}
        s._unk1 = None
        ok, r = s.t1(st); t2 = 0; u1 = s._unk1
        if not ok: return dict(solved=False, rounds=r, t2=0, st=st)
        while any(v == UNK for v in st.values()) and rules == "T2" and t2 < t2limit:
            prog = False
            for y in s.cells:
                if st[y] != UNK: continue
                for guess, other in ((WR, EMP), (EMP, WR)):
                    tr = dict(st); tr[y] = guess
                    if not s.t1(tr)[0]: st[y] = other; prog = True; break
                if prog: break
            if not prog: break
            t2 += 1; ok, rr = s.t1(st); r += rr
            if not ok: return dict(solved=False, rounds=r, t2=t2, st=st)
        solved = all(v != UNK for v in st.values())
        if solved:
            W = [y for y in s.cells if st[y] == WR]
            solved = len(W) == s.K and all(min(s.D[x][w] for w in W) == d for x, d in s.L.items())
        return dict(solved=solved, rounds=r, t2=t2, st=st, unk1=u1)
    def count(s, cap=2):
        """Exhaustive numpy brute force over all K-subsets of free cells (geodesic distances)."""
        idx = s.cells; m = len(idx)
        C = np.array(list(combinations(range(m), s.K)), dtype=np.int16)
        ok = np.ones(len(C), dtype=bool)
        for x, d in s.L.items():
            dist = np.array([s.D[x][y] for y in idx], dtype=np.int16)
            ok &= dist[C].min(axis=1) == d
        return int(min(ok.sum(), cap)) if cap else int(ok.sum())
def rp_grade(res, nL, n, K=0, bent=0):
    """score = open cells after wave 1 + 4*trial steps + K + bent clues (higher = harder)."""
    u = res.get("unk1") or 0
    return dict(rounds=res["rounds"], t2=res["t2"], lanterns=nL, unk1=u, score=u + 4*res["t2"] + K + bent)
def rp_generate(tier, seed, attempts=60):
    """Build-up then prune. Lanterns are obstacles, so every clue is recomputed whenever the
    lantern set changes."""
    p = RP_TIERS[tier]; rng = random.Random(seed); n, K = p["n"], p["K"]; best = None
    allcells = [(r, c) for r in range(n) for c in range(n)]
    maxL = p.get("maxL", (n * n * 2) // 5)
    for a in range(attempts):
        W = rng.sample(allcells, K)
        pool = [x for x in allcells if x not in W]; rng.shuffle(pool)
        Ls = []; solved = False
        for x in pool:
            if len(Ls) >= maxL: break
            if not rp_geometry_ok(n, set(Ls) | {x}): continue
            Ls.append(x)
            if len(Ls) >= max(1, p["minL"]):
                Lc = rp_clues(n, Ls, W)
                if rp_bent(Lc, W) >= p["minBent"] and Ripple(n, K, Lc).solve_human(p["rules"], p["t2"])["solved"]:
                    solved = True; break
        if not solved: continue
        order = Ls[:]; rng.shuffle(order)
        for x in order:
            if len(Ls) <= p["minL"]: break
            t = [y for y in Ls if y != x]
            if not t or not rp_geometry_ok(n, set(t)): continue
            Lt = rp_clues(n, t, W)
            if rp_bent(Lt, W) < p["minBent"]: continue
            if Ripple(n, K, Lt).solve_human(p["rules"], p["t2"])["solved"]: Ls = t
        L = rp_clues(n, Ls, W)
        res = Ripple(n, K, L).solve_human(p["rules"], p["t2"])
        if not res["solved"]: continue
        if p["rules"] == "T2" and res["t2"] == 0: continue  # T2 boards must use a trial step
        bt = rp_bent(L, W)
        if (res["unk1"] or 0) < p.get("minUnk1", 0): continue
        b = dict(n=n, K=K, lanterns=L, sol=sorted(W), grade=dict(rp_grade(res, len(L), n, K, bt), bent=bt), attempts=a + 1)
        if p["rmin"] <= res["rounds"] <= p["rmax"]: return b
    return None
def rp_validate(board, tier):
    p = RP_TIERS[tier]; P = Ripple(board["n"], board["K"], board["lanterns"])
    res = P.solve_human(p["rules"], p["t2"])
    return dict(legal=P.legal, unique=P.legal and P.count(2) == 1, noguess=res["solved"],
                grade=rp_grade(res, len(board["lanterns"]), board["n"], board["K"], rp_bent(board["lanterns"], board["sol"]) if "sol" in board else 0),
                in_band=p["rmin"] <= res["rounds"] <= p["rmax"] and (res["unk1"] or 0) >= p.get("minUnk1", 0))

# =====================================================================
# VIGIL
# =====================================================================
VG_TIERS = {   # mobile-capped daily ladder: at most 7 hours (slot = (358-40)/7 = 45 px at 390 px)
 "mon": dict(T=5,  N=3, maxlen=4, rules="T1", t2=0, rmin=1, rmax=3, maxclues=2, minclues=1),
 "tue": dict(T=6,  N=4, maxlen=5, rules="T1", t2=0, rmin=1, rmax=3, maxclues=2, minclues=1),
 "wed": dict(T=6,  N=4, maxlen=6, rules="T1", t2=0, rmin=2, rmax=4, maxclues=3, minclues=2),
 "thu": dict(T=7,  N=5, maxlen=6, rules="T1", t2=0, rmin=2, rmax=5, maxclues=3, minclues=2),
 "fri": dict(T=7,  N=5, maxlen=7, rules="T1", t2=0, rmin=3, rmax=6, maxclues=3, minclues=2),
 "sat": dict(T=7,  N=6, maxlen=7, rules="T1", t2=0, rmin=4, rmax=7, maxclues=3, minclues=2),
 "sun": dict(T=7,  N=6, maxlen=7, rules="T2", t2=3, rmin=4, rmax=9, maxclues=3, minclues=2),
 # member 'large' variants (Unlimited only; need a board width of at least 40 + 44*T px)
 "lg1": dict(T=8,  N=6, maxlen=7, rules="T1", t2=0, rmin=4, rmax=7, maxclues=3, minclues=2),
 "lg2": dict(T=9,  N=6, maxlen=8, rules="T1", t2=0, rmin=5, rmax=8, maxclues=4, minclues=2),
 "lg3": dict(T=10, N=6, maxlen=8, rules="T2", t2=3, rmin=4, rmax=9, maxclues=4, minclues=3),
}
NAMES = "ABCDEFGH"
def vg_clue_ok(c, s, lens):
    t = c[0]
    if t == "outBefore": a, b = c[1], c[2]; return s[a] + lens[a] - 1 < s[b]
    if t == "litBefore": a, b = c[1], c[2]; return s[a] < s[b]
    if t == "litAt":     a, h = c[1], c[2]; return s[a] <= h < s[a] + lens[a]
    if t == "darkAt":    a, h = c[1], c[2]; return not (s[a] <= h < s[a] + lens[a])
    raise ValueError(t)
class Vigil:
    def __init__(s, T, lens, prof, clues):
        s.T, s.lens, s.prof, s.clues = T, dict(lens), list(prof), [tuple(c) for c in clues]
        s.names = sorted(lens)
    def covers(s, a, st, h): return st <= h < st + s.lens[a]
    def t1(s, dom):
        """T1: H1 hour saturation (sure/possible counts), H2 clue arc-consistency."""
        rounds = 0
        while True:
            ch = False; snap = {a: set(d) for a, d in dom.items()}
            for h in range(s.T):
                sure = [a for a in s.names if all(s.covers(a, x, h) for x in snap[a])]
                poss = [a for a in s.names if any(s.covers(a, x, h) for x in snap[a])]
                need = s.prof[h]
                if len(sure) > need or len(poss) < need: return False, rounds + 1
                if len(sure) == need:
                    for a in poss:
                        if a not in sure:
                            nd = {x for x in dom[a] if not s.covers(a, x, h)}
                            if nd != dom[a]: dom[a] = nd; ch = True
                if len(poss) == need:
                    for a in poss:
                        nd = {x for x in dom[a] if s.covers(a, x, h)}
                        if nd != dom[a]: dom[a] = nd; ch = True
            for c in s.clues:
                if c[0] in ("litAt", "darkAt"):
                    a = c[1]; nd = {x for x in dom[a] if vg_clue_ok(c, {a: x}, s.lens)}
                    if nd != dom[a]: dom[a] = nd; ch = True
                else:
                    a, b = c[1], c[2]
                    na = {x for x in dom[a] if any(vg_clue_ok(c, {a: x, b: y}, s.lens) for y in dom[b])}
                    nb = {y for y in dom[b] if any(vg_clue_ok(c, {a: x, b: y}, s.lens) for x in na)}
                    if na != dom[a] or nb != dom[b]: dom[a], dom[b] = na, nb; ch = True
            if any(not d for d in dom.values()): return False, rounds + 1
            if not ch: return True, rounds
            rounds += 1
    def solve_human(s, rules="T1", t2limit=0, dom=None):
        dom = dom or {a: set(range(s.T - s.lens[a] + 1)) for a in s.names}
        ok, r = s.t1(dom); t2 = 0
        if not ok: return dict(solved=False, rounds=r, t2=0, dom=dom)
        while any(len(d) > 1 for d in dom.values()) and rules == "T2" and t2 < t2limit:
            prog = False
            for a in s.names:
                if len(dom[a]) < 2: continue
                for x in sorted(dom[a]):
                    tr = {b: set(d) for b, d in dom.items()}; tr[a] = {x}
                    if not s.t1(tr)[0]: dom[a].discard(x); prog = True; break
                if prog: break
            if not prog: break
            t2 += 1; ok, rr = s.t1(dom); r += rr
            if not ok: return dict(solved=False, rounds=r, t2=t2, dom=dom)
        solved = all(len(d) == 1 for d in dom.values())
        if solved:
            st = {a: next(iter(dom[a])) for a in s.names}; solved = s.check(st)
        return dict(solved=solved, rounds=r, t2=t2, dom=dom)
    def check(s, st):
        cnt = [0] * s.T
        for a in s.names:
            for h in range(st[a], st[a] + s.lens[a]): cnt[h] += 1
        return cnt == s.prof and all(vg_clue_ok(c, st, s.lens) for c in s.clues)
    def count(s, cap=2):
        n = 0
        for starts in product(*[range(s.T - s.lens[a] + 1) for a in s.names]):
            if s.check(dict(zip(s.names, starts))):
                n += 1
                if n >= cap: break
        return n
def vg_grade(res, ncl, N=0):
    """score = waves + 4*trial steps + number of candles (higher = harder)."""
    return dict(rounds=res["rounds"], t2=res["t2"], clues=ncl, candles=N, score=res["rounds"] + 4*res["t2"] + N)
def vg_generate(tier, seed, attempts=60):
    p = VG_TIERS[tier]; rng = random.Random(seed); T, N = p["T"], p["N"]
    for a in range(attempts):
        lens = dict(zip(NAMES[:N], sorted(rng.sample(range(1, p["maxlen"] + 1), N))))
        st = {c: rng.randrange(T - lens[c] + 1) for c in lens}
        prof = [0] * T
        for c in lens:
            for h in range(st[c], st[c] + lens[c]): prof[h] += 1
        pool = []
        for x in lens:
            for h in range(T):
                pool.append(("litAt", x, h) if st[x] <= h < st[x] + lens[x] else ("darkAt", x, h))
            for y in lens:
                if x != y:
                    if st[x] + lens[x] - 1 < st[y]: pool.append(("outBefore", x, y))
                    if st[x] < st[y]: pool.append(("litBefore", x, y))
        rng.shuffle(pool)
        # true clues in random order, darkAt last (order and litAt stay in the shuffled front)
        pool.sort(key=lambda c: 1 if c[0] == "darkAt" else 0)   # stable: random order, darkAt last
        cl = []
        while not Vigil(T, lens, prof, cl).solve_human(p["rules"], p["t2"])["solved"]:
            if not pool: break
            cl.append(pool.pop(0))
        for c in list(cl):
            t = [x for x in cl if x != c]
            if Vigil(T, lens, prof, t).solve_human(p["rules"], p["t2"])["solved"]: cl = t
        res = Vigil(T, lens, prof, cl).solve_human(p["rules"], p["t2"])
        if not res["solved"]: continue
        if p["rules"] == "T2" and res["t2"] == 0: continue  # T2 boards must use a trial step
        if len(cl) > p["maxclues"]: continue   # keep the clue list short (readability)
        if len(cl) < p["minclues"]: continue   # clues are the headline: the counts alone must NOT solve it
        kinds = {("order" if c[0] in ("outBefore", "litBefore") else "hour") for c in cl}
        if len(cl) >= 2 and len(kinds) < 2: continue   # mix order clues and hour clues
        if not (p["rmin"] <= res["rounds"] <= p["rmax"]): continue
        return dict(T=T, lens=lens, prof=prof, clues=cl, sol=st, grade=vg_grade(res, len(cl), N), attempts=a + 1)
    return None   # out-of-band boards are never returned; caller re-seeds
def vg_validate(board, tier):
    p = VG_TIERS[tier]; P = Vigil(board["T"], board["lens"], board["prof"], board["clues"])
    res = P.solve_human(p["rules"], p["t2"])
    return dict(unique=P.count(2) == 1, noguess=res["solved"], grade=vg_grade(res, len(board["clues"]), len(board["lens"])),
                in_band=p["rmin"] <= res["rounds"] <= p["rmax"])

# =====================================================================
# QUORUM
# =====================================================================
QM_TIERS = {   # weekend/member bonus; Mon/Thu/Sun tiers used for archive & unlimited difficulty
 "easy":   dict(n=4, moths=(6, 9),   maxpins=1),
 "medium": dict(n=5, moths=(10, 14), maxpins=2),
 "hard":   dict(n=6, moths=(15, 20), maxpins=2),
}
_QCACHE = {}
def qm_table(n):
    """All partitions of n×n into n connected districts of n cells (bitmask rows). Cached to .npy."""
    if n in _QCACHE: return _QCACHE[n]
    fn = f"/workspace/puzzle-slate/quorum_parts_{n}.npy"
    if os.path.exists(fn): _QCACHE[n] = np.load(fn); return _QCACHE[n]
    N = n * n; k = n
    def nb(x):
        r, c = divmod(x, n); o = []
        if r > 0: o.append(x - n)
        if r < n - 1: o.append(x + n)
        if c > 0: o.append(x - 1)
        if c < n - 1: o.append(x + 1)
        return o
    res = set()
    for s0 in range(N):
        stack = [frozenset([s0])]; seen = {stack[0]}
        while stack:
            cur = stack.pop()
            if len(cur) == k: res.add(cur); continue
            for x in cur:
                for y in nb(x):
                    if y not in cur and y > s0 - 0:  # allow all; dedupe by set
                        nx = cur | {y}
                        if nx not in seen: seen.add(nx); stack.append(nx)
    by_low = {}
    for st in res:
        m = sum(1 << x for x in st); low = min(st); by_low.setdefault(low, []).append(m)
    full = (1 << N) - 1; out = []
    def rec(used, parts):
        if used == full: out.append(parts[:]); return
        free = ~used & full; low = (free & -free).bit_length() - 1
        for m in by_low.get(low, []):
            if not m & used: parts.append(m); rec(used | m, parts); parts.pop()
    rec(0, [])
    arr = np.array(out, dtype=np.int64); np.save(fn, arr); _QCACHE[n] = arr; return arr
def popcount64(a):
    a = a.astype(np.uint64)
    a = a - ((a >> np.uint64(1)) & np.uint64(0x5555555555555555))
    a = (a & np.uint64(0x3333333333333333)) + ((a >> np.uint64(2)) & np.uint64(0x3333333333333333))
    a = (a + (a >> np.uint64(4))) & np.uint64(0x0F0F0F0F0F0F0F0F)
    return ((a * np.uint64(0x0101010101010101)) >> np.uint64(56)).astype(np.int64)
_QDID = {}
def qm_did(n):
    """DID[k, cell] = index of the district containing `cell` in carving k (int8). Cached."""
    if n in _QDID: return _QDID[n]
    P = qm_table(n); D = np.zeros((len(P), n * n), dtype=np.int8)
    for cell in range(n * n):
        D[:, cell] = np.argmax(((P >> np.int64(cell)) & 1) == 1, axis=1)
    _QDID[n] = D; return D
def qm_keys(n, moth):
    """One int64 key per carving encoding its sorted moth tallies (base n+1)."""
    P = qm_table(n); cnt = np.sort(popcount64(P & np.int64(moth)), axis=1)
    base = (n + 1) ** np.arange(n, dtype=np.int64)
    return cnt, (cnt * base).sum(axis=1)
def qm_key_of(n, tally):
    return int(sum(v * (n + 1) ** i for i, v in enumerate(sorted(tally))))
def qm_matches(n, moth, tally, pins, keys=None):
    """Indices of carvings whose sorted Moth tallies == tally and that respect pins.
    pins: list of (cell, sigil). Same sigil => same district; different sigils => different districts."""
    if keys is None: keys = qm_keys(n, moth)[1]
    ok = keys == qm_key_of(n, tally)
    if pins:
        D = qm_did(n)
        for i in range(len(pins)):
            for j in range(i + 1, len(pins)):
                same = D[:, pins[i][0]] == D[:, pins[j][0]]
                ok &= same if pins[i][1] == pins[j][1] else ~same
    return np.nonzero(ok)[0]
def qm_grade(n, moth, tally, pins, cnt=None):
    """Decoys: carvings whose sorted tallies are one moth away from target (L1 distance 2).
    Proxy for difficulty until the D1-D5 human solver exists."""
    P = qm_table(n)
    if cnt is None: cnt = qm_keys(n, moth)[0]
    l1 = np.abs(cnt - np.array(sorted(tally))).sum(axis=1)
    dec = int((l1 == 2).sum())
    return dict(decoys=dec, pins=len(pins), carvings=len(P), score=dec // 10 + 5 * (n - 4) - 3 * len(pins))
def qm_generate(tier, seed, attempts=400):
    p = QM_TIERS[tier]; n = p["n"]; rng = random.Random(seed); P = qm_table(n); qm_did(n)
    for a in range(attempts):
        nm = rng.randint(*p["moths"])
        moth = sum(1 << x for x in rng.sample(range(n * n), nm))
        cnt, keys = qm_keys(n, moth)
        uk, inv, counts = np.unique(keys, return_inverse=True, return_counts=True)
        order = np.argsort(counts, kind="stable")
        for ki in order[:5]:
            tally = [int(v) for v in cnt[np.argmax(inv == ki)]]
            if len(set(tally)) < 3: continue  # want varied tallies
            idx = np.nonzero(inv == ki)[0]
            truth = int(rng.choice(idx)); pins = []
            sol = [int(m) for m in P[truth]]
            cells = list(range(n * n)); rng.shuffle(cells)
            cur = qm_matches(n, moth, tally, pins, keys)
            while len(cur) > 1 and len(pins) < p["maxpins"]:
                bestc = None
                for c in cells[:12]:
                    if any(c == q[0] for q in pins): continue
                    did = next(i for i, m in enumerate(sol) if (m >> c) & 1)
                    trial = pins + [(c, did)]
                    k_ = len(qm_matches(n, moth, tally, trial, keys))
                    if bestc is None or k_ < bestc[0]: bestc = (k_, (c, did))
                pins.append(bestc[1]); cur = qm_matches(n, moth, tally, pins, keys)
            if len(cur) == 1:
                lab = {}; pins = [(c, lab.setdefault(d, len(lab))) for c, d in pins]
                return dict(n=n, moth=moth, tally=tally, pins=pins, sol=sol,
                            grade=qm_grade(n, moth, tally, pins, cnt), attempts=a + 1)
    return None
# =====================================================================
# Unified entry point used by the daily pipeline, archive and unlimited mode
# =====================================================================
GEN = {"stained": st_generate, "ripple": rp_generate, "vigil": vg_generate, "quorum": qm_generate}
def generate(ptype, tier, seed, max_reseeds=20):
    """Deterministic: tries seed, seed+1, ... until the type's generator returns a board."""
    for i in range(max_reseeds):
        b = GEN[ptype](tier, seed + i)
        if b is not None:
            b["seed_used"] = seed + i; b["reseeds"] = i; return b
    raise RuntimeError(f"generation failed {ptype}/{tier}/{seed}")
