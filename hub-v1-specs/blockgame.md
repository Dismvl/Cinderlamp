# [Block game — name TBD]: build-ready game design spec (Cinderlamp Hub, 5th game)

Owner: Cipher (Puzzle Design Lead) · For: Forge (Lead Engineer), Prism (art/UX), ALPHA · Status: **v1.1, ready to build** · 2026-12-24 (v1.1: ALPHA decisions of Dec 24 marked, Daily score tiers added)
Code id / `GAME_ID`: `blockgame`. Display name: **"[Block game — name TBD]"**. "Smoldr" came back as medium trademark risk, so the placeholder stays and no copy depends on that name.

Reference engine (source of truth for rules, scoring, seeding): `/workspace/hub-v1-specs/reference/blockgame_sim.py`
Bot kernels (benchmark only, not shipped): `reference/blockgame_fast.c`, `reference/blockgame_mc.c`
Cross-port test vectors: `reference/blockgame_test_vectors.json` · Benchmarks: `reference/blockgame_daily_benchmark.json`, `reference/blockgame_endless_benchmark.json`
Achievements: `/workspace/hub-v1-specs/achievements-block-addon.json`

> **One line:** Drag pieces from a tray of three onto the 8×8 hearth. Fill a whole row or column to kindle it. Keep kindling on back-to-back placements to build a smoldering combo.

---

## 0. Forge build list (read first)

**What to build:** a block-placement game with two modes (Daily Target with 3 score tiers, Endless), the Hub adapter, two Endless-only Coin sinks, and the No Ads hook.

| Order | Build | Spec | Done when |
|---|---|---|---|
| 1 | Rules engine port: board, 53-piece table, tray + refill, placement, row/column clears, dewdrops, scoring, game over | §2, §3, §6 | Reproduces every case in `blockgame_test_vectors.json` (AC-B1) |
| 2 | Seeding: SHA-256 → xoshiro128** streams `deal`, `swap`, `dewdrop` (same PRNG as Ember 2048) | §6 | Seed words, first u32s and first 6 trays match vectors |
| 3 | Play screen: 8×8 board (44 px cells), 3-slot tray, drag with ghost, line preview | §9, §10 | AC-B7 |
| 4 | Daily Target mode: target 200, unlimited retries, play continues past the target, attempts, Hub day 03:00, 03:30 grace, result | §4.1, §5 | AC-B4, AC-B8 |
| 4b | Daily score tiers: 200 / 480 / 660 (Kindled / Glowing / Blazing), best attempt per Hub day, chase Coins +3 / +5 inside the shared 30 cap, flame stages on results and share card | §4.3, §5 | AC-B12, AC-B13 |
| 5 | Endless mode: save/resume, personal bests | §4.2, §8 | AC-B6 |
| 6 | Coin sinks, Endless only: Swap 40, Continue 75. No undo or hint | §7 | AC-B5 |
| 7 | Hub adapter: Hub Light, 10 Daily Coins, streak with weekly forgiveness | §11 | AC-B8 |
| 8 | Monetization: No Ads $2.99, All-Access inclusion, tap-only paywall | §12 | AC-B9 |
| 9 | Achievements (3), analytics events, share card | §13, §14, §15 | AC-B10 |
| 10 | Feel pass with Prism: ember flavour, calm combo escalation, reduced motion | §10, §16 | AC-B11 |

Files: this spec `/workspace/hub-v1-specs/blockgame.md`; engine + vectors under `/workspace/hub-v1-specs/reference/`; art `/workspace/cinderlamp-hub-art/feel-v1/feel-spec.md` §4 and `feel-v1/block/`.
Re-run the reference: `cd /workspace/hub-v1-specs/reference && python3 blockgame_sim.py all` (selftest, 30-day Daily benchmark, Endless benchmark, vectors).

**Engine fixes made while finishing this spec (Dec 24):**
1. `BLOOM_POINTS = 25` was defined but never added to the score in `blockgame_sim.py`, while both C bot kernels did add it. The Python engine now adds +25 per kindled dewdrop, matching the kernels and the constant's intent.
2. Both bot kernels stored only 3 row masks per piece, so the two pieces taller than 3 rows (`I4_1`, `I5_1`) were mis-evaluated and the casual bot could stop while a legal move remained. Masks are now 5 rows; kernel and Python agree on 159,000 piece/board fit checks. Benchmark numbers below are from the fixed kernels.

**DECIDED (ALPHA, Dec 24):**
1. Daily Target = **200**.
2. **No undo and no hint.**
3. **Swap and Continue are Endless only** (never in Daily).
4. **Unlimited Daily retries**, and **play continues past the target** (the attempt runs on until "No more room").
5. **Daily score chase:** 3 score tiers shown as flame stages (§4.3).

---

## 1. Core rules (the 3-second grasp)

| Rule | Exact behaviour |
|---|---|
| Board | 8×8. Cell index `i = row*8 + col`, row 0 = top, col 0 = left. Starts empty except 4 dewdrop markers (§2.4). |
| Tray | 3 slots. Each slot holds one piece or is empty. A new tray of 3 is dealt only when **all 3 slots are empty** (after the 3rd piece of the tray is placed). |
| Pieces | 53 fixed orientations from 19 families (§2.2). **No rotation and no flipping**: each orientation is its own piece, exactly as dealt. |
| Place | Drag a tray piece onto the board. It lands only if every cell of the piece is inside the board and empty. Dewdrop markers do not block placement. An invalid drop returns the piece to its slot with no change. |
| Clear | After a placement, every row that is completely filled and every column that is completely filled is cleared **at the same time**. A cell where a cleared row and column cross is cleared once. |
| Dewdrop | A dewdrop is **kindled** when the cell it sits on is cleared by a line clear. Each kindled dewdrop scores +25 and respawns on a new empty cell (§2.4). |
| Combo | The combo count rises by 1 for each placement that clears at least one line, and resets to 0 on a placement that clears nothing. |
| Game over | When none of the remaining tray pieces fits anywhere on the board. Empty slots are ignored. Checked after each placement (and after the refill, if one happened). |
| No gravity | Pieces stay where they are placed. Nothing falls. |

No hints and no undo (DECIDED (ALPHA, Dec 24); see §16 for Prism's mock buttons).

---

## 2. Board, pieces and dewdrops

### 2.1 Coordinates
Rows are stored as 8-bit masks in the reference (`bit c` = column c). Any representation is fine in the port as long as vectors match.

### 2.2 Piece set (exact, from the engine)
Weights are **per orientation**. Total weight **211**. A deal draws `x = uniform(total weight of allowed pieces)` and walks piece indices 0..52 in order, subtracting weights (reference `weighted_pick`).

| Family | Cells | Orientations | Weight each | Tier | Family share | Orientation ids = index : shape (rows top→bottom, `/` separates rows) |
|---|---|---|---|---|---|---|
| O1 | 1 | 1 | 4 | small | 1.9% | O1=0: `#` |
| I2 | 2 | 2 | 6 | small | 5.7% | I2_0=1: `##` · I2_1=2: `#/#` |
| I3 | 3 | 2 | 7 | small | 6.6% | I3_0=3: `###` · I3_1=4: `#/#/#` |
| V3 | 3 | 4 | 6 | small | 11.4% | V3_0=5: `#./##` · V3_1=6: `.#/##` · V3_2=7: `##/.#` · V3_3=8: `##/#.` |
| I4 | 4 | 2 | 6 | mid | 5.7% | I4_0=9: `####` · I4_1=10: `#/#/#/#` |
| O4 | 4 | 1 | 8 | mid | 3.8% | O4=11: `##/##` |
| T4 | 4 | 4 | 4 | mid | 7.6% | T4_0=12: `###/.#.` · T4_1=13: `#./##/#.` · T4_2=14: `.#./###` · T4_3=15: `.#/##/.#` |
| S4 | 4 | 2 | 3 | mid | 2.8% | S4_0=16: `.##/##.` · S4_1=17: `#./##/.#` |
| Z4 | 4 | 2 | 3 | mid | 2.8% | Z4_0=18: `##./.##` · Z4_1=19: `.#/##/#.` |
| J4 | 4 | 4 | 4 | mid | 7.6% | J4_0=20: `.#/.#/##` · J4_1=21: `###/..#` · J4_2=22: `##/#./#.` · J4_3=23: `#../###` |
| L4 | 4 | 4 | 4 | mid | 7.6% | L4_0=24: `#./#./##` · L4_1=25: `..#/###` · L4_2=26: `##/.#/.#` · L4_3=27: `###/#..` |
| I5 | 5 | 2 | 5 | mid | 4.7% | I5_0=28: `#####` · I5_1=29: `#/#/#/#/#` |
| P5 | 5 | 4 | 4 | mid | 7.6% | P5_0=30: `##/##/#.` · P5_1=31: `##./###` · P5_2=32: `.#/##/##` · P5_3=33: `###/.##` |
| U5 | 5 | 4 | 3 | mid | 5.7% | U5_0=34: `#.#/###` · U5_1=35: `##/.#/##` · U5_2=36: `###/#.#` · U5_3=37: `##/#./##` |
| V5 | 5 | 4 | 3 | mid | 5.7% | V5_0=38: `#../#../###` · V5_1=39: `..#/..#/###` · V5_2=40: `###/..#/..#` · V5_3=41: `###/#../#..` |
| W5 | 5 | 4 | 2 | mid | 3.8% | W5_0=42: `#../##./.##` · W5_1=43: `..#/.##/##.` · W5_2=44: `##./.##/..#` · W5_3=45: `.##/##./#..` |
| T5 | 5 | 4 | 2 | mid | 3.8% | T5_0=46: `###/.#./.#.` · T5_1=47: `#../###/#..` · T5_2=48: `.#./.#./###` · T5_3=49: `..#/###/..#` |
| R6 | 6 | 2 | 4 | big | 3.8% | R6_0=50: `###/###` · R6_1=51: `##/##/##` |
| O9 | 9 | 1 | 3 | big | 1.4% | O9=52: `###/###/###` |

Tier shares: small 54/211 (25.6%), mid 146/211 (69.2%), big 11/211 (5.2%). No diagonal pieces, no 2×2-corner gaps other than those listed. The full table with cell offsets is in `blockgame_test_vectors.json → pieces`.

**Dealing is a pure seeded stream.** Each tray is 3 independent weighted picks from the `deal` stream, in slot order 0, 1, 2. The deal never looks at the board (no adaptive dealing), so every player on a Daily gets the same tray sequence whatever they do, until they use a Swap (Endless only).

### 2.3 Piece look
Piece identity is shape only. Colour is cosmetic: colour = `piece_index mod 4` → 0 rose, 1 iris, 2 marigold, 3 seafoam (Prism's four wax identities, each with its own glyph and pattern, §10). Colour never affects rules.

### 2.4 Dewdrop markers
- **Start:** 4 dewdrops on the empty board, one in each 4×4 quadrant, quadrant order top-left, top-right, bottom-left, bottom-right. For each quadrant `k = uniform(dewdrop stream, 16)`; the cell is `(qr + k div 4, qc + k mod 4)`.
- A dewdrop sits on a cell. Placing a piece on it covers it (shown as a covered marker); it stays there until that cell is cleared.
- **Kindled:** when a line clear removes a cell holding a dewdrop, that dewdrop is kindled: **+25**, and it respawns. Respawn: list empty cells that hold no dewdrop, in row-major order; pick `list[uniform(dewdrop stream, list.length)]`. One respawn per kindled dewdrop. If no such cell exists, it does not respawn.
- Dewdrops cleared by a Continue (Endless) are removed without points; then dewdrops are topped back up to 4 with the same respawn rule.
- Dewdrops never block placement and never cause clears by themselves.

Board encoding in vectors: `.` empty, `#` filled, `o` dewdrop on an empty cell, `*` filled cell covering a dewdrop.

---

## 3. Scoring

For each placement:

```
gain = 1 × cells in the piece                         (always)
if lines ≥ 1:
    combo += 1
    clear_pts = 10 × lines + multi_bonus(lines)
    gain += floor(clear_pts × combo_mult(combo) + 0.5)   (round half up)
    gain += 25 × dewdrops kindled by this clear
    if the board is completely empty after the clear: gain += 300
else:
    combo = 0
score += gain
```

| Lines cleared in one placement | multi_bonus |
|---|---|
| 1 | 0 |
| 2 | 20 |
| 3 | 60 |
| 4 | 120 |
| 5 | 200 |
| 6 or more | 300 |

| Combo (consecutive clearing placements) | 1 | 2 | 3 | 4 | 5 | 6 | 7+ |
|---|---|---|---|---|---|---|---|
| Multiplier | ×1.0 | ×1.5 | ×2.0 | ×2.5 | ×3.0 | ×3.5 | ×4.0 (cap) |

`combo_mult(combo) = min(4.0, 1.0 + 0.5 × (combo − 1))`. The multiplier applies only to the clear points (line points + multi bonus), not to placement points, dewdrop points or the board-clear bonus.

Worked examples (also in `blockgame_test_vectors.json → scoring_cases`):

| Case | Gain |
|---|---|
| Place O4, no clear | 4 |
| 1 line, combo 1 | 1 + 10 = 11 |
| 1 line, combo 2 | 1 + floor(10 × 1.5 + 0.5) = 16 |
| 1 line, combo 7 (cap) | 1 + 40 = 41 |
| Row + column = 2 lines, combo 1 | 1 + (20 + 20) = 41 |
| 2 rows + column = 3 lines, combo 2 | 1 + floor(90 × 1.5 + 0.5) = 136 |
| 1 line kindling 1 dewdrop, combo 1 | 1 + 10 + 25 = 36 |
| 1 line that empties the board | 1 + 10 + 300 = 311 |
| Placement that clears nothing at combo 3 | cells; combo → 0 |

---

## 4. Modes

### 4.1 Daily Target
- One Daily per **Hub day** (03:00 → 03:00 local). Seeded by the Hub day (§6), identical for every player.
- **Target: 200 points**, the same every day (config `blockgame.daily_target`). The header shows Score and Target, plus a progress bar.
- **Reached:** the moment score ≥ 200, the Daily is complete (tier 1, §4.3). A small calm banner "Kindled · Daily complete" appears; play is **not** interrupted. **Play continues past the target** until "No more room" (DECIDED (ALPHA, Dec 24)), so the player can chase tiers 2 and 3 in the same attempt. Store the score and placement count at the moment the target was reached, and the final score.
- **Attempt end:** when the board reaches "No more room", show the attempt result with its flame stage (§4.3). Options: **Try again** (restart the identical seeded board, `attempt += 1`) or **Back to Hub**. **Retries are unlimited** until the Hub day closes (DECIDED (ALPHA, Dec 24)). Reaching the target on any attempt completes the Daily. The Hub day's tier is the best tier of any credited attempt.
- **No Swap, no Continue, no Coin spends, no ads in Daily** (§7).
- Leaving mid-board saves the attempt; reopening resumes it. `started_at` is stored when the Daily board is first opened for that Hub day and is kept across attempts and app restarts.
- **Hub day and grace:** a Daily opened during Hub day D counts for D if finished before 03:00 local on D+1. **Open-board grace:** if it was opened before 03:00 on D+1 and is finished by 03:30:00 local on D+1, it still counts for D with full credit. Finished after 03:30, it is practice with no credit. A board opened at or after 03:00 belongs to the new Hub day. Reference: `hub_day_of()`, `daily_credit()`.
- Past Dailies: results viewable by all; replaying past dates is an All-Access perk and never touches streaks.

### 4.2 Endless
- Play until no tray piece fits. Seed = 128 random bits per run from the OS CSPRNG, hex (§6).
- Saved after every placement; one active run. "New run" asks to confirm if a run is in progress.
- **Personal bests:** Best Score, Best Combo, Most Lines in one run. A thin marker on the score bar shows the best score; it glows once when passed.
- Swap and Continue are available here (§7).
- Endless never lights the Hub Light and never grants Daily Coins.

### 4.3 Daily score tiers (DECIDED, ALPHA Dec 24)

Three score tiers, shown as **flame stages** on the Daily results screen. Tiers use the attempt's **final score** (the score when the attempt ends at "No more room", since play continues past the target).

| Tier | Score | Flame stage | Role | Coins |
|---|---|---|---|---|
| 1 | **200** | **Kindled** | The Daily clear. The only tier that counts for Hub Light, the streak and the daily clear | 10 (standard Daily Coins) |
| 2 | **480** | **Glowing** | Chase tier, cosmetic and streak-neutral | +3 |
| 3 | **660** | **Blazing** | Chase tier, cosmetic and streak-neutral | +5 |

- **Fixed every day.** The thresholds are the same on every Hub day (config `blockgame.daily_tiers = [200, 480, 660]`). See "Fixed or per-date" below.
- **Flame stages are cumulative:** reaching Blazing also lights Kindled and Glowing. Stage look is a small flame that grows: Kindled = small flame, Glowing = flame on glowing coals, Blazing = fuller flame with a warm halo. Each stage also differs by flame shape and a label, never by colour alone. Unreached stages are shown as faint outlines with their score, with no "missed" wording.
- **Best attempt per Hub day:** the day's tier = the highest tier reached by any credited attempt that Hub day. A later, lower attempt never lowers it.
- **Chase Coins:** +3 for tier 2 and +5 for tier 3, each paid **once per Hub day**, when the day's best tier first reaches that tier. They are cumulative: an attempt that goes straight from below 200 to 660 pays 10 + 3 + 5 = 18. An attempt that lifts the day from tier 1 to tier 2 pays +3; from tier 2 to tier 3 pays +5. Reference: `daily_tier()`, `daily_coins_earned()`, `daily_coin_award()`.
- **Shared cap:** all Daily Coins, including chase Coins, count against the hub-wide **30 Coins per Hub day** cap, and against the starting Hub day's cap when earned in the 03:30 grace. The award is clipped to the room left under the cap (for example, +3 with 28 already earned today pays +2). Once the cap is reached the results screen shows the neutral cap line from Prism's feel-spec §3.3; the flame stage is still shown and recorded.
- **Practice:** a Daily finished after the 03:30 grace is practice. It pays no Coins, including chase Coins, and does not change the credited day's tier.
- **Streak-neutral:** tiers 2 and 3 never affect the streak, Hub Light, Full Lantern or forgiveness. A day that reaches only tier 1 is a full Daily clear.
- **No guilt:** a tier not reached is never called missed, lost or failed. Copy for the next stage is neutral, e.g. "Glowing starts at 480." No countdowns, no red.
- **Share card** shows the flame stage reached (§14).

**Calibration.** Placement window: **35 placements**, the middle of the 30–40 range. Score after 35 placements = the score at placement 35, or the final score if the run ended earlier. Medians over the 30 Daily days 2026-12-18 → 2027-01-16:

| Window | Casual-bot median | Strong-bot median |
|---|---|---|
| 30 placements | 402.5 | 580 |
| **35 placements (chosen)** | **477.5 → tier 2 = 480** | **661 → tier 3 = 660** |
| 40 placements | 572 | 778.5 |

35 was chosen because it sits mid-window and gives a clear step between the two chase tiers (480 → 660).

**Fixed or per-date: fixed.** Day-to-day variation is real: at 35 placements the casual bot's score ranges from 193 to 753 (max/min 3.9, coefficient of variation 0.30). But that spread comes mostly from how long each seeded deal lets a run last, not from a different scoring pace, and retries are unlimited on the same seed. Per-date tiers set from that day's casual result would also make tier 2 trivial for a casual player, because a run that lasts 35 placements always ends at or above its own 35-placement score. Fixed tiers keep the chase comparable across days and keep the share card readable. Revisit if playtests show some dates where even strong play cannot reach Glowing (in the benchmark the strong bot missed 480 on 1 of 30 days, 2027-01-01, final score 425).

---

## 5. Daily completion and credit

| Outcome | Credit |
|---|---|
| Target (200) reached inside the Hub day, or within the 03:30 grace | Completed: streak day, Hub Light activity, 10 Daily Coins (hub-wide 30/day cap). Chase tiers from the best credited attempt add +3 / +5 inside the same cap (§4.3) |
| Target reached after the grace | Practice: no credit, no Coins (including chase Coins) |
| Board ends ("No more room") below target | Not completed; Try again available |

No seals or stars. The Daily clear is a single finish line at 200, which keeps it short (casual bot reaches 200 in a median of 16 placements); tiers 2 and 3 are the optional score chase (§4.3).

---

## 6. Deterministic seeding (exact)

### 6.1 PRNG
xoshiro128** on uint32 words, identical to Ember 2048 §6.1 (including `uniform(n)` rejection sampling and the all-zero-state replacement). Seed words = the 8 little-endian uint32s of a SHA-256 digest; each stream uses words 0..3 of its own digest.

### 6.2 Daily streams
```
key  = hub_day + "blockgame-v1"            // hub_day = "YYYY-MM-DD" of (local time − 3 h)
deal    = xoshiro(SHA-256(key + "|deal")[0..3])      // tray pieces
swap    = xoshiro(SHA-256(key + "|swap")[0..3])      // Swap replacements (Endless only; derived but unused in Daily)
dewdrop = xoshiro(SHA-256(key + "|dewdrop")[0..3])   // starting dewdrops and respawns
```
Start order: 4 starting dewdrops (quadrant order), then tray 1 (slots 0, 1, 2).

Vector, Hub day 2026-12-18: deal words `1822507144, 1467718341, 2791534716, 3265025885`; deal first u32 `1562006442`; tray 1 = `I3_1, U5_2, T4_3`; starting dewdrops at cells `12, 16, 51, 62`.

### 6.3 Endless streams
`run_seed` = 16 bytes hex. `key = run_seed + "blockgame-endless-v1"`, then the same three `|deal`, `|swap`, `|dewdrop` streams. Persist `run_seed` and all three live PRNG states.

### 6.4 Never
Never call `Math.random()` in game logic. Never advance a stream on an invalid drop, on resume, or for animation.

---

## 7. Coin sinks (Endless only)

| Sink | Price | Effect | Limit |
|---|---|---|---|
| **Swap** | 40 Coins | Replaces the chosen tray piece with the next piece from the `swap` stream (pure weighted pick, never board-dependent). | Any number per run, only on a filled slot |
| **Continue** ("Rekindle") | 75 Coins | At "No more room": clears the 3 rows with the most filled cells (ties → lowest row index first), removes dewdrops on those rows without points, resets combo to 0, tops dewdrops back up to 4, and play resumes with the same tray and score. | **1 per run** |

- **Daily: never.** No Swap, no Continue, no Coin buttons in Daily, on any attempt (DECIDED (ALPHA, Dec 24)). This keeps every Daily comparable.
- Prices are starter values in config (`blockgame.swap_cost`, `blockgame.continue_cost`), tunable without code changes.
- Buttons show the price and appear only from a player tap (Swap: tapping a tray piece's swap affordance; Continue: on the Endless "No more room" sheet). Never on launch, never auto-opened.
- Spends are idempotent (one spend id), work offline against the local balance, and sync later.
- Benchmark effect of one Continue (20 Endless seeds): casual median 733 → 1,226; strong median 1,916 → 4,360.

---

## 8. Data schema (JSON; additive to hub §5)

### 8.1 Daily result (one row per user per Hub day)
```jsonc
{ "user_id": "…", "avenue_id": "blockgame", "activity_id": "daily_target",
  "hub_day": "2026-12-24", "daily_n": 7, "target": 200,
  "status": "completed | ended | in_progress | practice",
  "attempts": 2, "started_at": "2026-12-24T21:10:00-08:00",
  "completed_attempt": 2, "score_at_target": 204, "placements_at_target": 17,
  "best_score": 612, "best_combo": 4, "lines": 22, "blooms": 6,
  "best_tier": 2, "flame_stage": "Glowing", "tier_scores": [200, 480, 660],
  "coins_awarded": { "clear": 10, "chase": 3 },
  "completed_at": "2026-12-24T21:19:40-08:00", "credit": "credited | practice",
  "engine_version": "blockgame-v1" }
```

### 8.2 In-progress board (Daily attempt or Endless run)
```jsonc
{ "mode": "daily | endless", "hub_day": "2026-12-24", "attempt": 2, "run_id": "uuid", "run_seed": "7fed…",
  "board": [0, 12, …8 row masks], "dewdrops": [12, 16, 51, 62],
  "tray": ["I3_1", null, "T4_3"], "tray_no": 4,
  "score": 140, "placements": 11, "combo": 2, "max_combo": 3, "lines_total": 6, "blooms": 2, "board_clears": 0,
  "deal_rng": [u32,u32,u32,u32], "swap_rng": [u32,u32,u32,u32], "dewdrop_rng": [u32,u32,u32,u32],
  "swaps_used": 0, "continues_used": 0, "target_reached": false, "tier_reached": 0,
  "started_at": "…", "updated_at": "…" }
```

### 8.3 Profile
```jsonc
{ "user_id": "…", "endless_best_score": 4359, "endless_best_combo": 5, "endless_best_lines": 121,
  "daily_best_score": 2551, "daily_best_tier": 3, "daily_tier_counts": { "1": 12, "2": 7, "3": 4 },
  "daily_streak": { "current": 4, "best": 9, "last_credited_hub_day": "2026-12-24" } }
```

---

## 9. Layout and input (390×844 portrait)

- Prism layout: 8×8, **44 px cells**, board 352 px, well padding 6 px (364 px), 13 px margins at 390 px. Tray: three slots 124 px tall, tray cells 28 px.
- Drag: the piece scales to 44 px cells and floats **96 px above the finger** so the finger never hides it. Snap target = the board cell under the piece's top-left cell.
- Ghost: landing cells show the ghost style when the piece can land, the blocked style when it cannot. Lines that would clear on drop are previewed with the clearing style.
- Invalid drop: piece glides back to its slot.
- Tap targets ≥ 44×44 px. Screen reader: announce piece, landing cell, lines kindled, combo and score.
- **`timer_visible: false`.** `elapsed_ms` (foreground time) is recorded for stats only. No countdowns anywhere.

---

## 10. Flavour and feel (fire / ember, all-ages, calm)

| Game term | Player-facing flavour |
|---|---|
| Line clear | "Kindled" line. Lines glow warm and fade into embers. |
| Combo ≥ 2 | "Smoldering combo ×N" (N = combo count). Embers build with the combo: a small ember row beside the combo counter gains one glow step per combo level, capped at 7. |
| Multi-line clear | "2 lines kindled", "3 lines kindled" |
| Dewdrop kindled | "Dewdrop kindled · +25" |
| Board clear | "Hearth cleared · +300" |
| Game over | "No more room" (never "Game over" in red) |
| Continue | "Rekindle" |
| Daily flame stages | "Kindled" (200), "Glowing" (480), "Blazing" (660): a small flame that grows; stage shown by flame shape and label (§4.3) |
| Covered streak day | **"Your embers rest"** (matches the other games' pattern), second line "It will warm again whenever you return." |
| Miss with no forgiveness left | "A fresh start" |

Calm rules (Prism feel-spec §0): no screen shake, no red or full-screen flashes, at most 16 motes on screen, every animation has a reduced-motion version, no state shown by colour alone (pieces carry glyph + pattern; cell states carry outline style), sound muted by default, `timer_visible: false`, no countdowns, no guilt or "don't miss" copy.

Combo escalation stays calm, as Prism drew it: escalation only adds to the label count and the ember row, never speed, and glow rises by at most +0.05.

---

## 11. Hub adapter contract

```jsonc
{ "avenue_id": "blockgame", "display_name_key": "blockgame.title", "hub_order": 5,
  "daily_activities": ["daily_target"], "streak_kinds": ["daily_target"], "headline_streak": "daily_target",
  "ledger_tab": true, "perk_namespace": "blockgame", "status": "beta" }
```
```ts
blockgameToHub(r): HubActivityResult = {
  avenue_id: "blockgame", activity_id: "daily_target", date: r.hub_day,
  played: r.attempts > 0, completed: r.status === "completed" && r.credit === "credited",
  seals: 0, headline: `${r.best_score} points`
}
```
- **Hub Light:** any 1 completed daily activity hub-wide; **Full Lantern:** any 2 the same day. The block game Daily contributes one activity when the target is reached. Endless never lights the Hub.
- **Daily Coins:** 10 on a credited Daily completion, plus the chase-tier Coins (+3 Glowing, +5 Blazing, once per Hub day, §4.3), all inside the hub-wide 30 Coins per Hub day cap. Grace completions count against the starting Hub day's cap.
- **Streak:** the game's own Daily streak counts credited Hub days. **1 missed day per ISO week is forgiven automatically** (Monday 03:00 → Monday 03:00, Hub days), for every player, never sold, no carry-over, via the hub's shared streak engine. Covered-day copy: "Your embers rest". Missed-day evaluation waits for an open board until it finishes or 03:30, as for the other games.

---

## 12. Monetization

| Product | Price | Effect |
|---|---|---|
| **[Block game] No Ads** | **$2.99** one-off | `blockgame.no_ads`; removes interstitials in this game |
| All-Access | $4.99/mo · $39.99/yr | Includes block game No Ads, plus replaying past Dailies |

- Ads: free tier only. Interstitial only when *starting* a new Endless run, at most every 3rd new run and ≥ 4 min apart. Never in Daily, never mid-run, never on a result sheet.
- **The paywall / purchase sheet opens only on a player tap** (for example the No Ads entry in Settings or the game menu). Never on launch, never after a run, never from a result screen.
- Nothing purchasable changes Daily rules, target or credit.

---

## 13. Achievements (addon, 3)

| Id | Title | Condition | Coins | Tier |
|---|---|---|---|---|
| `bg_first_target` | First Kindling | Reach the Daily Target once | 25 | bronze |
| `bg_combo_5` | Smoldering Streak | Reach combo 5 in any run | 75 | silver |
| `bg_seven_targets` | Seven Embers | Reach the Daily Target on 7 different days | 100 | gold |

Same schema as `achievements-v1.json`. Rewards follow the per-game pattern (25 / 75 / 100). Adds 200 Coins to the 1,100-Coin starter pool. File: `achievements-block-addon.json`.

---

## 14. Share card

```
[Block game — name TBD] #7 · Daily
🔥🔥 Glowing · 612 points (Daily clear 200)
Best combo ×4 · 22 lines kindled
cinderlamp.app/b
```
Flame stage line: one 🔥 per stage reached (Kindled 🔥, Glowing 🔥🔥, Blazing 🔥🔥🔥) plus the stage name; if the target was not reached, line 2 reads "312 points" with no flame. The stage is also conveyed by the name, not the emoji alone.
Endless: `[Block game — name TBD] · Endless · 4,359 · best combo ×5`. No board image needed; optional mini-board keepsake uses piece glyphs, never colour alone. Share is never covered or delayed on results.

---

## 15. Analytics events

`bg_daily_start {hub_day, attempt}`, `bg_daily_complete {hub_day, attempt, placements, score_at_target, credit}`, `bg_daily_attempt_end {hub_day, attempt, score, tier, flame_stage, credited}`, `bg_daily_tier {hub_day, attempt, tier, score, placements}` (each time an attempt first reaches a tier), `bg_daily_best_tier {hub_day, best_tier, prev_best_tier}` (when the Hub day's best tier rises), `bg_daily_chase_coins {hub_day, tier, coins_awarded, clipped_by_cap}`, `bg_endless_start {run_id}`, `bg_endless_end {run_id, score, placements, max_combo, lines, blooms, swaps, continued}`, `bg_place {mode, piece, lines, combo, bloom}` (sampled), `bg_swap {run_id, slot, cost}`, `bg_continue {run_id, cost}`, `bg_pb_passed {score}`, `bg_share {mode}`.

---

## 16. Art alignment (Prism feel-v1 §4 and `block/`)

Aligned: 8×8 grid, **44 px cells**, 352 px board, tray of 3, ghost / blocked / clearing cell states, drag lift 96 px, calm combo escalation (label count only, glow +0.05 max, mote caps 10 / 14, total 16), results headline "No more room", +10 Daily Coins with the 30/day meter, CVD-safe wax pieces (palette check PASS, lowest pair 24.2).

Conflicts and gaps for Prism:
1. **Buttons:** the play and combo mocks show **Undo, Hint, Pause**. This spec has no undo and no hint. Replace with **Swap (Endless only)**, Settings, and Back to Hub. Pause is not needed (no timer).
2. **Dewdrops:** no dewdrop marker is drawn in any mock. Needs an empty-marker and a covered-marker look, distinguishable by shape, plus the "kindled" moment.
3. **Flavour:** mocks and copy are garden/stone ("the garden is full for today", "soft stone lift"). Switch to ember copy (§10), e.g. "Daily #1 · the hearth is full for today."
4. **Combo label:** "Combo ×3" reads as a multiplier but shows the combo count (combo 3 = ×2.0 score). Use "Smoldering combo ×3" and, if the multiplier is shown, show it separately as "score ×2".
5. **Daily target:** mocks show SCORE / BEST / COMBO. Daily needs the tier markers (200 / 480 / 660) on the score progress; Endless keeps BEST.
6. **Name placeholder:** art uses "[5th game]"; the spec placeholder is "[Block game — name TBD]".
7. Results mock shows "Play again"; in Daily the retry button is "Try again" (retries are unlimited).
8. **Flame stages:** the three Daily flame stages (Kindled / Glowing / Blazing, §4.3) are not drawn yet. They need shape differences as well as glow, and a calm stage-up (no flash).

---

## 17. Verified results (reference engine, Dec 24)

**Selftest:** `python3 blockgame_sim.py selftest` → **55 checks, 0 failed, SELFTEST PASS** (47 rules checks + 8 Daily tier and Coin checks).

**Bots:** *random* = uniform random legal placement (200 trials per Daily, own RNG); *casual* = greedy on immediate score with a light board-shape tie-break; *strong* = searches every order of the remaining tray pieces and avoids stranding a tray piece. Bots never see future trays.

### 17.1 Daily benchmark, 30 Hub days 2026-12-18 → 2027-01-16

| Bot | Final score at game over: min / median / max |
|---|---|
| Random (6,000 runs) | 18 / 51 / 498 |
| Casual (30 days) | 193 / 724 / 3,613 |
| Strong (30 days) | 425 / 2,518 / 7,522 |

| Target | Casual days reached | Strong days reached | Random runs reached | Days where random hit at least once in 200 trials |
|---|---|---|---|---|
| **200 (chosen)** | **29/30 = 96.7%** | **30/30 = 100%** | **4.7%** | 30/30 |
| 250 | 25/30 = 83.3% | 30/30 | 2.0% | 25/30 |
| 300 | 25/30 = 83.3% | 30/30 | 0.8% | 23/30 |
| 400 | 23/30 = 76.7% | 30/30 | 0.15% | 7/30 |

- **Daily Target = 200** (DECIDED (ALPHA, Dec 24)): the casual bot reaches it on most days (29/30) and the random bot sometimes (4.7% of runs; 13.4% if a random player uses 3 attempts).
- Casual bot misses 200 only on 2027-01-01 (193).
- Placements to reach 200: casual median 16 (10–23), strong median 12 (6–18), random hits median 18. Casual plays a median of 48 placements to game over.
- Board clears were not seen in any of the 30 Daily bot runs (rare bonus).

### 17.2 Endless benchmark, 20 seeds (`blockgame-endless-bench-i`)

| Bot | Runs | Score min / median / max | Placements median | Max combo median |
|---|---|---|---|---|
| Random | 100 | 21 / 56 / 187 | 11 | 1 |
| Casual | 20 | 223 / 733 / 2,196 | 48 | 3 |
| Strong | 20 | 677 / 1,916 / 8,259 | 88 | 3 |

One Continue: casual median 733 → 1,226; strong median 1,916 → 4,360.

### 17.3 Daily score tiers (final score of the attempt)

Bots play every attempt to "No more room", as players now can (play continues past the target). Rates = share of days (casual, strong) or runs (random, 6,000 runs).

| Bot | Tier 1 · Kindled (200) | Tier 2 · Glowing (480) | Tier 3 · Blazing (660) |
|---|---|---|---|
| Random | 4.7% of runs | 0.03% of runs (2 of 6,000; on 2 of 30 days) | 0% |
| Casual | 96.7% (29/30 days) | 63.3% (19/30 days) | 53.3% (16/30 days) |
| Strong | 100% (30/30 days) | 96.7% (29/30 days) | 86.7% (26/30 days) |

Casual bot's best tier by day: Blazing 16, Glowing 3, Kindled 10, below target 1. Strong bot: Blazing 26, Glowing 3, Kindled 1.

For reference, measured at the 35-placement calibration window instead of at the end of the attempt: casual tier 2 43.3%, tier 3 6.7%; strong tier 2 96.7%, tier 3 50.0%. Final-score rates are higher because runs keep scoring after placement 35.

### 17.4 Test vectors
`reference/blockgame_test_vectors.json`: piece table; 3 Daily Hub days (2026-12-18, 2026-12-24, 2027-01-01) with seed words, stream states, first 8 u32s, first 6 trays, swap stream, full casual and strong traces to game over; 2 Endless seeds with traces; 10 scoring cases; Hub day and 03:30 grace cases; one scripted Swap + Continue case; `daily_tiers`: thresholds, stage names, 11 score → tier cases, 13 Coin award cases (including cap clipping and practice), and the casual bot's tier for each of the 30 benchmark days.

---

## 18. Acceptance criteria

- **AC-B1** Port reproduces every value in `blockgame_test_vectors.json` (pieces, seed words, streams, trays, traces, scoring cases, swap/continue case, daily tier cases).
- **AC-B2** No rotation or flipping; pieces land exactly as dealt. Tray refills only when all 3 slots are empty. Deal is never board-dependent.
- **AC-B3** Scoring matches §3, including simultaneous row + column clears, round half up, combo cap ×4 from combo 7, +25 per kindled dewdrop, +300 board clear, combo reset on a non-clearing placement.
- **AC-B4** Daily target 200; completion is recorded at the target and play continues until "No more room"; retries are unlimited and Try again restarts the identical seed; no undo, hint, Swap, Continue, Coin spend or ad in Daily.
- **AC-B5** Endless: Swap 40 and Continue 75 per §7; Continue once per run, clears the 3 fullest rows, resets combo, tops dewdrops to 4.
- **AC-B6** Daily attempt and Endless run resume exactly (board, tray, dewdrops, score, combo, all three PRNG states) after an app kill.
- **AC-B7** 390 px: 44 px cells, 3 tray slots, dragged piece 96 px above the finger, ghost/blocked states by outline style; `timer_visible: false`.
- **AC-B8** Hub adapter: credited Daily lights Hub Light; 2 activities = Full Lantern; 10 Daily Coins within the 30 cap; 03:00 Hub day and 03:30 grace honoured (vectors); streak forgives 1 missed day per ISO week; covered-day copy "Your embers rest".
- **AC-B9** No Ads $2.99 and All-Access inclusion; purchase sheet opens only on a player tap; no ads in Daily.
- **AC-B10** The 3 achievements unlock from their metrics and pay 25 / 75 / 100 Coins automatically.
- **AC-B11** No shake, no red or full-screen flash, ≤ 16 motes, reduced-motion versions, CVD-safe by shape and pattern, no countdowns or guilt copy.
- **AC-B12** Daily tiers are 200 / 480 / 660 (Kindled / Glowing / Blazing), fixed every Hub day, computed from the attempt's final score; the Hub day's tier is the best credited attempt; only tier 1 affects Hub Light, streak and the daily clear; results and share card show the flame stage; unreached stages use neutral copy.
- **AC-B13** Chase Coins: +3 for tier 2 and +5 for tier 3, each once per Hub day, cumulative, clipped to the shared 30 Coins per Hub day cap (the starting Hub day's cap in the grace), and never paid for practice after the grace. Matches `daily_tiers.coin_award_cases`.

---

## 19. Open decisions

Closed: Daily Target 200; no undo or hint; Swap and Continue Endless only; unlimited Daily retries; play continues past the target; Daily score tiers (all DECIDED (ALPHA, Dec 24)). Garden Tour now covers 5 games.

Still open:
1. **Name.** "Smoldr" came back medium trademark risk; the display name stays "[Block game — name TBD]".
2. **Chase Coin amounts.** +3 / +5 proposed; ALPHA/Nova may tune (config `blockgame.chase_coins`).
3. **Flame stage art** (Kindled / Glowing / Blazing) and dewdrop art, plus the ember re-skin of Prism's mocks (§16).
4. **Fixed tiers on hard dates.** Strong bot missed 480 on 1 of 30 benchmark days; revisit if playtests show dates where Glowing is out of reach.
