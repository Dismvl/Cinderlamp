# Almanac: Daily Challenge Trivia Word Game (Hub v1 spec)

Owner: Cipher (Puzzle Design Lead) · For: Forge (build), Prism (art & UX), ALPHA · Date: 2026-12-17 (PT)
Status: **build-ready**. Hub placement: Hub v1 lineup (Mirrorwick, Starpeaks, Ember 2048, Almanac). Hub rules referenced here are the locked Hub v1 rules in `puzzle-design-docs/hub-progression.md`.
Content file: `/workspace/hub-v1-specs/almanac-90-day-bank.json` (90 days × 5 clues). Section 9 defines the contract and section 9.4 records the bank check status.

---

## 0. Summary

- **One cozy theme, five linked trivia clues, five letter-stone banks.** The player reads a one-sentence clue, taps chunky botanical letter stones into exact blanks, and presses **Light** to check.
- **3 tries per clue.** After the third miss the answer is revealed and the set moves on, so nobody hard-stalls.
- **Spark Hint** puts one correct letter into its exact slot and locks it there.
- **Each clue ends in one of three pip states:** 🕯️ solved cleanly, ✨ solved with a Spark Hint, 🌑 revealed. The five pips make a spoiler-free share card.
- **Modes:** Daily Almanac (one shared theme per local date), Curio Archives (past dailies), Endless Theme Sprints (5-clue sets by category).
- **No timer on screen by default, no keyboard needed, one-handed play at 390 px.**

---

## 1. Core loop (3-second comprehension)

### 1.1 Daily content
- Every local date D presents **5 linked trivia clues under 1 theme** (for example *"Things That Glow at Night"*, *"Moon Lore"*, *"Night-Blooming Garden"*).
- The bank as a whole covers the five pillars: `astronomy`, `botany`, `folklore`, `moonlight`, `curiosities`. Each day carries one primary pillar in `category` (used for Theme Sprints). Individual clues inside a day may touch other pillars; they are linked by the theme.
- Clues **ramp gently**: clue #1 is breezy, #5 is clever. `difficulty` equals `order` (1..5).

### 1.2 Screen anatomy (one clue at a time, top to bottom, 390 px)
| Zone | Content | Notes |
|---|---|---|
| Top bar | Back to Hub, **Almanac #N**, settings | No timer shown (`timer_visible: false`) |
| Theme header | Theme title, e.g. *Things That Glow at Night* | Shown on every clue |
| Progress | **5-pip progress bar** + text "1 of 5" | Finished pips show their result glyph (🕯️ / ✨ / 🌑); the current pip is outlined; future pips are empty outlines |
| Clue card | Almanac page with pressed-flower margins; the **1-sentence clue (≤ 110 characters)** | Minimum 18 px type, wraps to at most 3 lines |
| Blanks | **Exact letter blanks**, one box per answer letter (4–10 boxes) | Each box never narrower than **32 px**, even for 10-letter answers |
| Letter stone bank | **10–12 letter stones** in **2 rows of 5–6**, each stone **≥ 48 × 52 px** | Holds every letter of the answer (with repeats) plus plausible distractors |
| Action row | **Backspace** (⌫), **Spark Hint** (✦ with remaining count), **Light** (submit) | Each ≥ 48 px tall |

**3-second test:** blanks plus a tray of letter stones read as "spell the word" with no tutorial. First-run help is one line under the blanks: *"Tap stones to spell the answer."* It disappears after the first correct Light.

### 1.3 Input
- **Tap a stone:** it moves into the **leftmost empty blank**; the stone in the bank becomes an empty socket (kept in place so the tray never reflows).
- **Tap a filled blank** that holds a player-placed letter: that letter returns to its socket.
- **Backspace:** returns the **rightmost player-placed** letter. Locked Spark Hint letters are skipped and never removed.
- **Tap a locked Spark Hint letter:** nothing happens (it shows a small lock notch).
- Stones already placed cannot be tapped again in the bank.
- **Desktop web physical keyboard (optional):** A–Z places the first unused matching stone if one exists (otherwise a soft amber flash on the bank); Backspace removes; Enter = Light. No on-screen QWERTY keyboard is ever shown on mobile.
- Answers are single uppercase English words `A–Z`, no spaces, hyphens or accents.

---

## 2. Submission, attempts and Spark Hints

### 2.1 Submit rule (unambiguous)
1. **There is no auto-submit.** Filling the last blank never checks the word by itself, so a mis-tap on the last stone can never cost a try.
2. The **Light** button is disabled (dimmed, not hidden) until **every blank is filled**. When every blank is filled it brightens.
3. Tapping **Light** (or pressing Enter) checks the word against `answer`. Comparison is exact and case-insensitive.
4. **Correct:** the word glows warm, a small candle lights on the page margin, the clue's `fact_note` appears for at least 1.5 s with a **Next** button (tap anywhere to continue). The pip is set (section 3.1).
5. **Wrong:** the try counter for that clue goes down by 1. Player-placed letters return to their sockets; locked Spark Hint letters stay. The blanks get a **soft amber outline and a gentle amber pulse (≈ 300 ms)**; the clue card shows the tries left ("2 tries left"). No red. Under reduced motion the pulse becomes a static amber outline plus the text. **No shake** (hub polish rule: no shake, no red).

### 2.3 Three tries per clue
- **3 attempts per clue.** The counter is per clue and resets for each new clue.
- Wrong guesses never erase Spark Hint letters and never change letters the player has not placed.
- Resubmitting the same wrong word counts as another attempt (the UI shows "You tried that word" but still counts it).
- **After the 3rd miss:** the clue switches to the **reveal state**. The bank is disabled, the answer is shown in the blanks in a muted "moonlit" style, the `fact_note` is shown, and one button appears: **Reveal & continue** (primary), which records pip 🌑 and advances. There is no way to keep guessing. (Copy stays gentle: "The answer was **FIREFLY**.")
- Clues are played in `order` 1 → 5; there is no skipping ahead and no going back to a finished clue.

### 2.2 Spark Hint
- **Effect:** reveals **1 unrevealed letter in its exact slot** and **locks** it (lock notch + slightly different stone texture, so the state is not colour-only). Player-placed letters already in blanks are left alone; the hint never overwrites or removes them, even if the player's letter there is wrong — it picks a slot that is empty or holds a wrong player letter, and if the slot holds a wrong player letter that letter returns to the bank.
- **Slot choice:** the leftmost slot that does not already hold the correct letter (locked or player-placed correct). Deterministic, so hints are reproducible.
- **If a Spark Hint fills the last slot that was not already correct and every blank is now correct,** the clue is solved automatically as ✨ (no Light tap needed).
- **Allowance per Daily Almanac board (shared across its 5 clues):**
  | Player | Spark Hints per daily board |
  |---|---|
  | Free | **1 free** + up to **2 more via opt-in rewarded ad** (max 3 total) |
  | Almanac No Ads ($2.99) or All-Access | **Unlimited** |
- The rewarded-ad offer appears only when the player taps Spark Hint with 0 remaining and fewer than 2 ad hints used. It is never shown automatically.
- Using **any** Spark Hint on a clue marks that clue as **hinted**: if solved, its pip is ✨ instead of 🕯️. Clean prestige stays intact for clues solved without hints.
- A Spark Hint can be used at any time on the current clue while tries remain, including after wrong guesses.
- **Curio Archives and Theme Sprints:** free players get 1 Spark Hint per set (no ad top-ups needed for sprint play; ad top-ups stay available, max 2); No Ads / All-Access unlimited. Same pip rules.

---

## 3. Scoring, seals, completion and share card

### 3.1 Pip states (one per clue)
| Pip | Meaning | Exact condition |
|---|---|---|
| 🕯️ | **Solved cleanly** | Solved with **0 Spark Hints** on that clue (wrong guesses allowed) |
| ✨ | **Solved with Spark Hint** | Solved and **≥ 1 Spark Hint** was used on that clue |
| 🌑 | **Revealed** | 3 misses, answer revealed |

Wrong guesses do **not** change the pip. They matter only for the Clean seal (3.3).

### 3.2 Completion and Hub Light
- The Daily Almanac is **finished** when all 5 clues have a final pip.
- **Daily completion (counts as an Almanac daily activity):** finished all 5 clues **and solved at least 1** (🕯️ or ✨). This lights the **Hub Light** for date D if the set was started on D and finished before **03:00 local on D+1** (shared §3 cutoff).
- A set where all 5 clues were revealed (0 solved) is recorded as finished but **does not** light the Hub Light and **does not** grow the Almanac streak. The result screen says "Tomorrow's Almanac is waiting." with no penalty language.
- Hub adapter output (see 8.3): `completed: true` only under the rule above.

### 3.3 Seals (0–3 per Daily Almanac)
| Seals | Condition |
|---|---|
| 0 | Finished with 0–2 clues solved |
| ⭐ 1 seal | Finished with **≥ 3 of 5 solved** (revealed clues allowed) |
| ⭐⭐ 2 seals | **5 of 5 solved** (hints and wrong guesses allowed) |
| ⭐⭐⭐ 3 seals | **Clean:** 5 of 5 solved, **0 Spark Hints** used on the board, **0 wrong guesses** on the board |

Seals are cosmetic prestige; they never affect Hub Light, Full Lantern or streaks. Membership never changes seals.

### 3.4 Almanac streak
- **Almanac Daily streak** +1 for each consecutive local date whose Daily Almanac was completed (≥ 1 solved). Independent of every other avenue streak (hub Rule #1).
- One missed day per ISO week is forgiven automatically (same calm rule as the Mirrorwick Daily streak). Forgiveness is Almanac's own; the hub may borrow it for Hub Light coverage but never spends it.
- Archives and Theme Sprints never affect the streak.

### 3.5 Result screen
Shows the 5 pips, "k of 5 solved", seals, the 5 answers with their `fact_note` (a small "Learn" list, the cozy payoff), the Almanac streak, and **Share**. No ads, no paywall on the result screen.

### 3.6 Spoiler-free share card
```
Almanac #42 · Things That Glow at Night
🕯️🕯️🕯️✨🕯️ 5/5
cinderlamp.app
```
- Line 1: `Almanac #N · {theme_title}`. The theme title is not a spoiler.
- Line 2: the five pips in clue order, then `k/5` solved.
- Line 3: the hub short link.
- **Never** included: answers, clues, letters, tries, time.
- **Accessible text fallback** (also used for screen readers and copy-as-text where emoji rendering is poor): `Cinderlamp Almanac #42: 5/5, 4 clean, 1 hinted` — format `Cinderlamp Almanac #{N}: {solved}/5, {clean} clean, {hinted} hinted` plus `, {revealed} revealed` only when revealed > 0.
- Example with a reveal: pips `🕯️🌑🕯️✨🕯️ 4/5`; fallback `Cinderlamp Almanac #42: 4/5, 3 clean, 1 hinted, 1 revealed`.
- Image card (Prism): almanac page, pressed-flower margin, five candle pips drawn as glyphs with distinct shapes (lit candle / sparkle / crescent), not colour alone.

---

## 4. Modes

### 4.1 Daily Almanac
- One shared curated theme per **local date** (the hub day, changing at local midnight; late finish until 03:00 local on D+1).
- `#N = days_since_launch_date + 1` (launch date = #1), the same numbering as the rest of Cinderlamp.
- **Content mapping:** `day_index = ((N - 1) mod bank_length) + 1`. With the 90-day bank, #91 reuses day_index 1, and so on, until a remote JSON pack extends the bank. A remote pack must keep existing `day_index` values unchanged and append new ones, so past results stay reproducible. `bank_length` = number of days in the loaded pack.
- Launch date is a config value shared with the hub `#N`.
- Same set for everyone on calendar date D.

### 4.2 Curio Archives
- Play any **past** Daily Almanac.
- **All-Access:** any past day.
- **Free:** today, plus yesterday while it is still open before the **03:00 local cutoff** on the following day. Earlier days are shown as a browsable calendar of the player's own results; opening one shows the All-Access sheet only after a tap (never a pop-up).
- Almanac No Ads alone does **not** unlock archives (it removes ads and gives unlimited Spark Hints only).
- Archive plays never light Hub Light, never change streaks, never change a past daily result.

### 4.3 Endless Theme Sprints
- Pick a category: **Astronomy, Botany, Folklore, Moonlight, Curiosities, or Mixed**.
- A sprint is an endless run of **5-clue sets**. Each set shows the pip result at the end and offers **Next set**.
- **Sources (non-spoiler):** (a) a dedicated sprint pool if one is shipped later; (b) **completed archive days**, meaning days whose `day_index` belongs to a daily date **before today** that the player has finished, or any past daily date once it is closed. For free players whose archives are locked, sprints draw only from past daily dates that are **closed and at least 7 days old**, so sprint play cannot leak upcoming or recent dailies.
- **Category sets:** a category sprint builds a 5-clue set from clues of past days in that category, ordered by `difficulty` ascending (ties broken by source `day_index`, then `order`). Because clues from several days are combined, the set header shows the category name instead of a theme title, e.g. *"Botany Sprint"*.
- **Mixed:** replays full past daily sets in their original theme and order.
- **Deterministic order:** the sprint sequence for a player is seeded by `hash(player_seed, category, sprint_index)`; no set repeats until the eligible pool is exhausted, then it reshuffles.
- Sprints never affect Hub Light, Full Lantern, seals ledger dailies or streaks; they keep personal stats (sets finished, clean sets).
- **Free access:** Theme Sprints are an All-Access perk for unlimited play. Free players get **1 sprint set per local day**; after that the All-Access sheet is offered on tap only. *(Proposal; flag for ALPHA if a different free allowance is preferred.)*

---

## 5. Difficulty and content rules (editorial)
- `difficulty` 1 = common, widely known answer; 5 = clever, needs the theme plus careful recall. Because `difficulty == order`, the ramp is fixed.
- Clue ≤ 110 characters, one sentence, no answer word or obvious inflection of it inside the clue (e.g. clue for FIREFLY must not contain "firefly").
- Answers 4–10 letters, uppercase A–Z, common English spelling (US spelling in the bank unless noted).
- Letter bank distractors should be **plausible** (letters common in the theme's vocabulary) and must not let the player form an alternative valid answer to the clue. Editorial check: list any other English word formable from the bank that also answers the clue; if one exists, change distractors or rewrite.
- Every clue has a `fact_note`: one or two verified sentences shown after the clue resolves.
- Regional fairness: avoid clues that only one country's players can answer unless the theme signals it.

---

## 6. 390 px mobile layout, touch and accessibility (Prism + Forge)

### 6.1 Layout budget at 390 × 844
| Element | Size rule |
|---|---|
| Side margins | 16 px → 358 px content width |
| Letter stones | **≥ 48 × 52 px**, gap ≥ 6 px. 6 stones per row: 6 × 48 + 5 × 6 = 318 px ≤ 358. 5 per row centred |
| Stone rows | 2 rows (5–6 each), row gap ≥ 8 px |
| Blanks | width = min(44, floor((358 − (n − 1) × 4) / n)), **never < 32 px**; n = answer length 4–10. For n = 10: (358 − 36) / 10 = 32.2 → 32 px ✔. Height ≥ 44 px |
| Action buttons | Backspace, Spark Hint, Light: ≥ 48 px tall, Light ≥ 120 px wide |
| 360 px screens | Side margins drop to 10 px, giving 340 px content. 6 stones: 6 × 48 + 5 × 6 = 318 ≤ 340 ✔. 10 blanks: 10 × 32 + 9 × 2 = 338 ≤ 340 ✔ (blank gap shrinks to 2 px only below 376 px) |
| Type | clue ≥ 18 px; letters on stones ≥ 22 px, bold |

### 6.2 Touch
- Every stone, blank, button ≥ 44 px in both dimensions; stones ≥ 48 × 52 px.
- Tap targets do not overlap; 6 px gaps are part of the stone's hit slop up to the midpoint.
- One-handed: bank and action row sit in the lower 45 % of the screen.

### 6.3 CVD-safe and accessibility cues
- Pip states differ by **glyph shape**: 🕯️ lit candle, ✨ sparkle, 🌑 crescent, plus text in the result list ("Clean", "Hinted", "Revealed").
- Wrong word: amber outline + text "2 tries left"; never red, never shake.
- Locked hint letters: lock notch + texture, not colour alone.
- Used stones: empty socket outline, not just faded.
- Screen reader labels: "Letter stone F", "Blank 3 of 7, empty", "Blank 2 of 7, R, hint locked", "Light, check answer", "2 tries left".
- WCAG 2.2 AA contrast; respects `prefers-reduced-motion`, hub `cb_mode` and `patterns`.
- `timer_visible: false` by default; time is recorded silently and never shown on share.

### 6.4 Sound and haptics
Soft stone "clack" on place, warm chime on correct, low wooden tap on wrong (no buzzer). Light haptic on place, success haptic on solve. All follow hub sound/haptics settings.

---

## 7. Monetization touchpoints
| Product | Price | Almanac effect |
|---|---|---|
| **Almanac No Ads** | **$2.99** one-off | No ads in Almanac; **unlimited Spark Hints**; rewarded ads stay available only if the player chooses (none needed) |
| **Cinderlamp All-Access** | **$4.99/mo or $39.99/yr** (annual pre-selected, 7-day trial, $24.99 founding first year) | Everything in Almanac No Ads, plus full **Curio Archives**, unlimited **Theme Sprints**, all included themes |
| Theme packs | $1.99–$2.99 | Almanac page skins (e.g. Cathedral Glass where tokens exist) |

- Free players: full Daily Almanac every day, 1 free Spark Hint per daily (+ up to 2 rewarded), today + open yesterday.
- No interstitial ads in Almanac. Rewarded ads are opt-in, only from the Spark Hint tap.
- No paywall on launch, mid-clue, or on the result screen.
- Nothing sold changes seals, pips, answers or streaks.

---

## 8. State, persistence and hub adapter

### 8.1 Per-set state
```jsonc
{
  "mode": "daily | archive | sprint",
  "date": "2026-12-17",            // daily/archive date; sprint: null
  "n": 42,                          // Almanac #N; sprint: null
  "day_index": 42,                  // source day for daily/archive/mixed; sprint category: null
  "category": "botany",             // sprint category or day's category
  "clue_index": 2,                  // 0..4
  "clues": [
    { "order": 1, "placed": ["F", null, "R", null, null, null, null],
      "locked": [false, false, false, false, false, false, false],
      "misses": 1, "hints_used": 0, "pip": null }   // pip: "clean" | "hinted" | "revealed" | null
  ],
  "hints_free_left": 1, "hints_ad_used": 0,
  "started_at": "…", "finished_at": null
}
```
State is saved after every tap so closing the app resumes exactly.

### 8.2 Pip derivation
```
if revealed: pip = "revealed"
else if solved and hints_used == 0: pip = "clean"
else if solved: pip = "hinted"
```

### 8.3 Hub Light adapter (result record)
```jsonc
{
  "avenue_id": "almanac",
  "activity": "daily_almanac",
  "date": "2026-12-17",
  "completed": true,          // all 5 clues finished AND solved >= 1, before 03:00 local D+1
  "solved": 5, "clean": 4, "hinted": 1, "revealed": 0,
  "wrong_guesses": 0,
  "seals": 2,                 // 0..3 per 3.3
  "pips": ["clean", "clean", "clean", "hinted", "clean"],
  "archive": false            // archive/sprint results never count for Hub Light
}
```
- Hub Light: date D lit if any daily activity completed for D, including `almanac.completed` with `archive: false`.
- Full Lantern: **any 2 daily activities** completed on the same local date D (e.g. Daily Almanac + Daily Reflection).

---

## 9. JSON schema contract (content bank)

### 9.1 Shape
```json
{
  "schema_version": 1,
  "days": [
    {
      "day_index": 1,
      "theme_id": "things-that-glow-at-night",
      "theme_title": "Things That Glow at Night",
      "category": "botany",
      "clues": [
        {
          "order": 1,
          "difficulty": 1,
          "clue": "Summer beetle whose lantern-like abdomen flashes to attract mates.",
          "answer": "FIREFLY",
          "letter_bank": ["F", "I", "R", "E", "F", "L", "Y", "A", "N", "S", "T"],
          "fact_note": "..."
        }
      ]
    }
  ]
}
```
Optional top-level metadata keys (for example `launch_note`, `pack_version`) may be present; clients ignore unknown keys.

### 9.2 Validation invariants (content build fails on any violation)
1. `schema_version` is `1`. `days` is a non-empty array.
2. `day_index`: integer, unique, contiguous `1..len(days)` in ascending order.
3. `theme_id`: lowercase kebab-case `^[a-z0-9]+(-[a-z0-9]+)*$`, unique across days.
4. `theme_title`: non-empty string, ≤ 40 characters.
5. `category` ∈ {`astronomy`, `botany`, `folklore`, `moonlight`, `curiosities`}.
6. `clues`: exactly 5 entries.
7. `order`: the set {1, 2, 3, 4, 5}; clues sorted by `order`.
8. `difficulty`: integer 1..5, and `difficulty == order`.
9. `clue`: non-empty string, **≤ 110 characters**; must not contain its `answer` (case-insensitive).
10. `answer`: matches `^[A-Z]{4,10}$` (uppercase ASCII A–Z, length 4–10). Unique within its day.
11. `letter_bank`: array of **10–12** single-character strings, each matching `^[A-Z]$`.
12. **Multiset rule:** for every letter, `count(letter in letter_bank) ≥ count(letter in answer)`. The remaining bank entries are distractors (1 to 12 − len(answer) of them, at least 10 − len(answer)).
13. `fact_note`: non-empty string.
14. Answers should be unique across the whole bank where possible (warn, not fail) to keep sprints fresh.

### 9.3 Reference validator (Python)
```python
import json, re, collections
CATS = {"astronomy", "botany", "folklore", "moonlight", "curiosities"}
def validate(path):
    d = json.load(open(path)); errs = []
    if d.get("schema_version") != 1: errs.append("schema_version")
    ids = set()
    for i, day in enumerate(d["days"], 1):
        p = f"day {i}"
        if day.get("day_index") != i: errs.append(f"{p}: day_index")
        tid = day.get("theme_id", "")
        if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", tid) or tid in ids: errs.append(f"{p}: theme_id")
        ids.add(tid)
        if not day.get("theme_title") or len(day["theme_title"]) > 40: errs.append(f"{p}: theme_title")
        if day.get("category") not in CATS: errs.append(f"{p}: category")
        cl = day.get("clues", [])
        if len(cl) != 5: errs.append(f"{p}: clue count"); continue
        if [c.get("order") for c in cl] != [1, 2, 3, 4, 5]: errs.append(f"{p}: order")
        seen = set()
        for c in cl:
            q = f"{p} clue {c.get('order')}"
            if c.get("difficulty") != c.get("order"): errs.append(f"{q}: difficulty")
            clue, ans, bank = c.get("clue", ""), c.get("answer", ""), c.get("letter_bank", [])
            if not clue or len(clue) > 110: errs.append(f"{q}: clue length {len(clue)}")
            if not re.fullmatch(r"[A-Z]{4,10}", ans): errs.append(f"{q}: answer {ans!r}")
            if ans and ans.lower() in clue.lower(): errs.append(f"{q}: answer in clue")
            if ans in seen: errs.append(f"{q}: duplicate answer in day")
            seen.add(ans)
            if not (10 <= len(bank) <= 12) or any(not re.fullmatch(r"[A-Z]", x or "") for x in bank):
                errs.append(f"{q}: letter_bank shape")
            bc, ac = collections.Counter(bank), collections.Counter(ans)
            if any(bc[k] < v for k, v in ac.items()): errs.append(f"{q}: bank missing answer letters")
            if not c.get("fact_note"): errs.append(f"{q}: fact_note")
    return errs
```

### 9.4 Bank check (run 2026-12-17 PT)
`almanac-90-day-bank.json` was **not present** in `/workspace/hub-v1-specs/` when this spec was written, so the bank itself has not been checked. The contract above matches the schema given for it. Run 9.3 on the bank before content integration.

---

## 10. Acceptance criteria
- **AC-A1 (loop):** A new player sees theme, "1 of 5", clue, blanks and stones on first open; tapping a stone fills the leftmost empty blank; tapping a filled player blank or Backspace returns that letter.
- **AC-A2 (submit):** Filling the last blank never checks automatically; Light is enabled only when all blanks are filled; a wrong Light costs exactly one try, returns player letters, keeps locked hint letters, shows amber outline + tries left, no red, no shake.
- **AC-A3 (tries):** After exactly 3 misses the reveal state appears; Reveal & continue records 🌑 and advances; clue 5 then ends the set.
- **AC-A4 (hints):** A Spark Hint locks one correct letter in its exact slot; free allowance is 1 + up to 2 rewarded per daily; Almanac No Ads and All-Access are unlimited; any hint on a clue makes a solved pip ✨.
- **AC-A5 (completion):** Hub Light credit iff all 5 clues finished and ≥ 1 solved, started on D and finished before 03:00 local D+1; archives and sprints never credit.
- **AC-A6 (seals):** Seals follow 3.3 exactly for every combination of pips and wrong guesses (unit tests: 2 solved → 0; 3 solved → 1; 5 solved with hints → 2; 5 solved, 0 hints, 0 wrong → 3; 5 solved, 0 hints, 1 wrong → 2).
- **AC-A7 (share):** Share text matches 3.6 and never contains answers, clues or letters; fallback string matches the format.
- **AC-A8 (seeding):** `day_index = ((N − 1) mod bank_length) + 1`; #1 → 1, #90 → 90, #91 → 1.
- **AC-A9 (content):** The validator in 9.3 returns no errors for the shipped bank.
- **AC-A10 (layout):** At 390 px every stone is ≥ 48 × 52 px and every blank ≥ 32 px for 4–10 letter answers; pip states are distinguishable in grayscale.
