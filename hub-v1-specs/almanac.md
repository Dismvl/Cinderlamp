# Almanac: Daily Challenge Trivia Word Game (Hub v1 spec)

Owner: Cipher (Puzzle Design Lead) · For: Forge (build), Prism (art & UX), ALPHA · Date: 2026-12-17 (PT)
Status: **build-ready**. Hub placement: Hub v1 lineup (Mirrorwick, Starpeaks, Ember 2048, Almanac). Hub rules referenced here are the locked Hub v1 rules in `puzzle-design-docs/hub-progression.md`.
Content file: `/workspace/hub-v1-specs/almanac-90-day-bank.json` (90 days × 5 clues). Section 9 defines the contract and section 9.4 records the bank check status.

---

## 0. Summary

- **One cozy theme, five linked trivia clues, five letter-stone banks.** The player reads a one-sentence clue, taps chunky botanical letter stones into exact blanks, and presses **Light** to check.
- **3 tries per clue.** After the third miss the answer is revealed and the set moves on, so nobody hard-stalls.
- **Hint ladder (per clue, in order):** step 1 locks the **first letter**; step 2 **lights the answer's stones** in the bank; step 3 is a **full reveal for Coins**. Steps 1-2 mark the clue hinted (✨); a reveal is 🌑 and never counts as solved.
- **Each clue ends in one of three pip states:** 🕯️ solved cleanly, ✨ solved with a hint (ladder step 1 or 2), 🌑 revealed (3 misses or a Coin reveal). The five pips make a spoiler-free share card.
- **Modes:** Daily Almanac (one shared theme per Hub day, 03:00 to 03:00 local), Curio Archives (past dailies), Endless Theme Sprints (5-clue sets by category).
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
| Action row | **Backspace** (⌫), **Hint** (✦ with remaining step count; label shows the next ladder step), **Light** (submit) | Each ≥ 48 px tall |

**3-second test:** blanks plus a tray of letter stones read as "spell the word" with no tutorial. First-run help is one line under the blanks: *"Tap stones to spell the answer."* It disappears after the first correct Light.

### 1.3 Input
- **Tap a stone:** it moves into the **leftmost empty blank**; the stone in the bank becomes an empty socket (kept in place so the tray never reflows).
- **Tap a filled blank** that holds a player-placed letter: that letter returns to its socket.
- **Backspace:** returns the **rightmost player-placed** letter. Locked hint letters (step 1) are skipped and never removed.
- **Tap a locked hint letter:** nothing happens (it shows a small lock notch).
- Stones already placed cannot be tapped again in the bank.
- **Desktop web physical keyboard (optional):** A–Z places the first unused matching stone if one exists (otherwise a soft amber flash on the bank); Backspace removes; Enter = Light. No on-screen QWERTY keyboard is ever shown on mobile.
- Answers are single uppercase English words `A–Z`, no spaces, hyphens or accents.

---

## 2. Submission, attempts and hints

### 2.1 Submit rule (unambiguous)
1. **There is no auto-submit.** Filling the last blank never checks the word by itself, so a mis-tap on the last stone can never cost a try.
2. The **Light** button is disabled (dimmed, not hidden) until **every blank is filled**. When every blank is filled it brightens.
3. Tapping **Light** (or pressing Enter) checks the word against `answer`. Comparison is exact and case-insensitive.
4. **Correct:** the word glows warm, a small candle lights on the page margin, the clue's `fact_note` appears for at least 1.5 s with a **Next** button (tap anywhere to continue). The pip is set (section 3.1).
5. **Wrong:** the try counter for that clue goes down by 1. Player-placed letters return to their sockets; locked hint letters stay. The blanks get a **soft amber outline and a gentle amber pulse (≈ 300 ms)**; the clue card shows the tries left ("2 tries left"). No red. Under reduced motion the pulse becomes a static amber outline plus the text. **No shake** (hub polish rule: no shake, no red).

### 2.3 Three tries per clue
- **3 attempts per clue.** The counter is per clue and resets for each new clue.
- Wrong guesses never erase hint letters or step-2 lights and never change letters the player has not placed.
- Resubmitting the same wrong word counts as another attempt (the UI shows "You tried that word" but still counts it).
- **After the 3rd miss:** the clue switches to the **reveal state**. The bank is disabled, the answer is shown in the blanks in a muted "moonlit" style, the `fact_note` is shown, and one button appears: **Reveal & continue** (primary), which records pip 🌑 and advances. There is no way to keep guessing. (Copy stays gentle: "The answer was **FIREFLY**.")
- Clues are played in `order` 1 → 5; there is no skipping ahead and no going back to a finished clue.

### 2.2 Hint ladder (replaces the single Spark Hint)
Each clue has its own **3-step ladder**. Steps are taken **in order** on the current clue: step 2 is offered only after step 1 has been used on that clue, and step 3 only after step 2. One tap of **Hint** applies the next step. A hint step can be used at any time while tries remain, including after wrong guesses. Hint letters and lights stay after a wrong guess.

| Step | Name | Exact effect | Cost |
|---|---|---|---|
| 1 | **First letter** | The answer's **first letter is placed in slot 1 and locked** (lock notch + hint stone texture). If slot 1 holds a wrong player letter, that letter returns to its bank socket; if it already holds the correct letter, it is simply locked. | 1 hint step from the allowance |
| 2 | **Light the stones** | Every bank stone that belongs to the answer is **lit** (warm glow + a small dot under the stone, so it is not colour-only). Distractor stones stay dim. Lit repeats match the answer's letter counts: if the answer uses a letter twice, two stones of that letter are lit. Stones the player has already placed stay lit in their blanks. The lights persist for the rest of the clue. | 1 hint step from the allowance |
| 3 | **Reveal** | The full answer is shown in the blanks in the muted moonlit style with its `fact_note`, and the clue ends with pip 🌑. | **60 Coins** (never free, never an ad) |

**Why step 2 is "light the stones" and not "letter count":** the blanks already show the exact length, so a letter count would add nothing. Lighting the answer's stones removes the distractors from consideration but leaves the **order** to the player, so the clue still has to be solved by reasoning. It is the most useful help that does not hand over the answer. Locking one more letter was rejected because it repeats step 1 and helps less on long words.

- **Auto-solve:** if step 1 locks the only slot that was not already correct and every blank is now correct (possible only when the player had filled the rest correctly), the clue is solved automatically as ✨.
- **Step 2 never solves by itself;** the player still places the letters and presses Light.
- **Allowance of hint steps per Daily Almanac board (shared across its 5 clues; steps 1 and 2 each use one step):**
  | Player | Hint steps per daily board |
  |---|---|
  | Free | **1 free** + up to **2 more via opt-in rewarded ad** (max 3 total) + further steps 1-2 for **40 Coins** each (existing Extra Spark Hint price) |
  | Almanac No Ads ($2.99) or All-Access | **Unlimited steps 1-2** |
- The rewarded-ad offer appears only when a free player taps Hint with 0 steps remaining and fewer than 2 ad steps used. The 40-Coin offer appears only after the free and ad steps are used. Neither is shown automatically.
- **Reveal (step 3)** costs 60 Coins for every player, including No Ads and All-Access. It is offered only after steps 1 and 2 on that clue, from the Hint button's step-3 state, and only from a player tap. If the balance is below 60, the button shows the price dimmed with the balance; no purchase sheet opens automatically.
- A reveal bought with Coins ends the clue immediately: it is **not solved**, counts as 🌑, and **does not count as solved for seals** (3.3). The 3-miss reveal is unchanged and free.
- Using **step 1 or step 2** on a clue marks that clue **hinted**: if solved, its pip is ✨ instead of 🕯️. Clean prestige stays intact for clues solved without hints.
- Steps already used on a clue are saved with the clue, so resuming never re-charges or re-offers them.
- **Curio Archives and Theme Sprints:** free players get 1 free hint step per set (ad top-ups stay available, max 2; then 40 Coins per step); No Ads / All-Access unlimited steps 1-2; reveal 60 Coins. Same pip rules.

## 3. Scoring, seals, completion and share card

### 3.1 Pip states (one per clue)
| Pip | Meaning | Exact condition |
|---|---|---|
| 🕯️ | **Solved cleanly** | Solved with **no hint steps** on that clue (wrong guesses allowed) |
| ✨ | **Solved with a hint** | Solved and **ladder step 1 or 2** was used on that clue |
| 🌑 | **Revealed** | 3 misses, or a **Coin reveal** (step 3). Not solved in either case |

Wrong guesses do **not** change the pip. They matter only for the Clean seal (3.3).

### 3.2 Completion and Hub Light
- The Daily Almanac is **finished** when all 5 clues have a final pip.
- **Daily completion (counts as an Almanac daily activity):** finished all 5 clues **and solved at least 1** (🕯️ or ✨). This lights the **Hub Light** for Hub day D if the set was opened during Hub day D (03:00 local on D to 02:59 local on D+1) and finished during Hub day D, **or** finished by **03:30 local on D+1** when it was started before 03:00 (finish grace, 4.1). A finish after 03:30 local on D+1 is practice only.
- A set where all 5 clues were revealed (0 solved, including Coin reveals) is recorded as finished but **does not** light the Hub Light and **does not** grow the Almanac streak. The result screen says "Tomorrow's Almanac is waiting." with no penalty language.
- Hub adapter output (see 8.3): `completed: true` only under the rule above.

### 3.3 Seals (0–3 per Daily Almanac)
| Seals | Condition |
|---|---|
| 0 | Finished with 0–2 clues solved |
| ⭐ 1 seal | Finished with **≥ 3 of 5 solved** (revealed clues allowed) |
| ⭐⭐ 2 seals | **5 of 5 solved** (hint steps and wrong guesses allowed; a revealed clue, by 3 misses or Coin reveal, is not solved) |
| ⭐⭐⭐ 3 seals | **Clean:** 5 of 5 solved, **0 hint steps** used on the board, **0 wrong guesses** on the board |

Seals are cosmetic prestige; they never affect Hub Light, Full Lantern or streaks. Membership never changes seals.

### 3.4 Almanac streak
- **Almanac Daily streak** +1 for each consecutive Hub day whose Daily Almanac was completed (≥ 1 solved). Independent of every other avenue streak (hub Rule #1).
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
- Line 2: the five pips in clue order, then `k/5` solved. A Coin reveal shows 🌑, the same as a 3-miss reveal, and is not counted in `k`.
- Line 3: the hub short link.
- **Never** included: answers, clues, letters, tries, time.
- **Accessible text fallback** (also used for screen readers and copy-as-text where emoji rendering is poor): `Cinderlamp Almanac #42: 5/5, 4 clean, 1 hinted` — format `Cinderlamp Almanac #{N}: {solved}/5, {clean} clean, {hinted} hinted` plus `, {revealed} revealed` only when revealed > 0.
- "Hinted" means ladder step 1 or 2 was used and the clue was then solved. Example with a reveal (3 misses or Coin reveal): pips `🕯️🌑🕯️✨🕯️ 4/5`; fallback `Cinderlamp Almanac #42: 4/5, 3 clean, 1 hinted, 1 revealed`.
- Image card (Prism): almanac page, pressed-flower margin, five candle pips drawn as glyphs with distinct shapes (lit candle / sparkle / crescent), not colour alone.

---

## 4. Modes

### 4.1 Daily Almanac
- One shared curated theme per **Hub day**. **Hub day (DECIDED ALPHA/Alley, Dec 17):** the Hub day runs **03:00 to 03:00 local for every game**. Hub day D runs from 03:00 local on calendar date D to 02:59 local on D+1. The Daily Almanac for Hub day D appears at 03:00 local on D and closes at 03:00 local on D+1. Between 00:00 and 02:59 local, the current Hub day is still the previous calendar date. There is no separate "Finish yesterday" or late-finish window.
- **Finish grace (ALPHA addition):** a Daily Almanac **started before 03:00 local on D+1** and **finished by 03:30 local on D+1** still counts for Hub day D (Almanac streak, daily Coins, Hub Light, Full Lantern, seals). If it is finished **after 03:30**, it is saved as **practice only** with no credit to D or to the new Hub day. A board first opened at or after 03:00 on D+1 is the new Hub day's board.
- **Gentle results copy:** a finish inside the grace shows the normal result with the small line "Counted for yesterday's Almanac." A practice finish shows the normal pips and answers with the line "Saved as practice. Today's Almanac is ready." Same styling as any result: no red, no warning icon, no penalty language.
- `#N = Hub days since the launch Hub day + 1` (launch Hub day = #1), the same numbering as the rest of Cinderlamp. The Hub day is `localDate(now − 3 h)` in local wall-clock time.
- **Content mapping:** `day_index = ((N - 1) mod bank_length) + 1`. With the 90-day bank, #91 reuses day_index 1, and so on, until a remote JSON pack extends the bank. A remote pack must keep existing `day_index` values unchanged and append new ones, so past results stay reproducible. `bank_length` = number of days in the loaded pack.
- The launch Hub day is a config value shared with the hub `#N`.
- Same set for everyone during Hub day D. Store the board's Hub day when it is opened and credit by that stored value.

### 4.2 Curio Archives
- Play any **past** Daily Almanac.
- **All-Access:** any past day.
- **Free:** the **current Hub day's** Daily Almanac only. There is no "open yesterday". Every earlier Hub day is archive (All-Access). Earlier days are shown as a browsable calendar of the player's own results; opening one shows the All-Access sheet only after a tap (never a pop-up).
- Almanac No Ads alone does **not** unlock archives (it removes ads and gives unlimited hint steps 1-2 only).
- Archive plays never light Hub Light, never change streaks, never change a past daily result.

### 4.3 Endless Theme Sprints
- Pick a category: **Astronomy, Botany, Folklore, Moonlight, Curiosities, or Mixed**.
- A sprint is an endless run of **5-clue sets**. Each set shows the pip result at the end and offers **Next set**.
- **Sources (non-spoiler):** (a) a dedicated sprint pool if one is shipped later; (b) **completed archive days**, meaning days whose `day_index` belongs to a daily date **before today** that the player has finished, or any past daily date once it is closed. For free players whose archives are locked, sprints draw only from past Hub days that are **closed and at least 7 Hub days old**, so sprint play cannot leak upcoming or recent dailies.
- **Category sets:** a category sprint builds a 5-clue set from clues of past days in that category, ordered by `difficulty` ascending (ties broken by source `day_index`, then `order`). Because clues from several days are combined, the set header shows the category name instead of a theme title, e.g. *"Botany Sprint"*.
- **Mixed:** replays full past daily sets in their original theme and order.
- **Deterministic order:** the sprint sequence for a player is seeded by `hash(player_seed, category, sprint_index)`; no set repeats until the eligible pool is exhausted, then it reshuffles.
- Sprints never affect Hub Light, Full Lantern, seals ledger dailies or streaks; they keep personal stats (sets finished, clean sets).
- **Free access:** Theme Sprints are an All-Access perk for unlimited play. Free players get **1 sprint set per Hub day**; after that the All-Access sheet is offered on tap only. *(Proposal; flag for ALPHA if a different free allowance is preferred.)*

---

## 5. Difficulty and content rules (editorial)
- `difficulty` 1 = common, widely known answer; 5 = clever, needs the theme plus careful recall, but stays fair (see the clue 5 rule below). Because `difficulty == order`, the ramp is fixed.
- Clue ≤ 110 characters, one sentence, no answer word or obvious inflection of it inside the clue (e.g. clue for FIREFLY must not contain "firefly").
- Answers 4–10 letters, uppercase A–Z, common English spelling (US spelling in the bank unless noted).
- Letter bank distractors should be **plausible** (letters common in the theme's vocabulary) and must not let the player form an alternative valid answer to the clue. Editorial check: list any other English word formable from the bank that also answers the clue; if one exists, change distractors or rewrite.
- Every clue has a `fact_note`: one or two verified sentences shown after the clue resolves.
- Regional fairness: avoid clues that only one country's players can answer unless the theme signals it.
- **Clue 5 is hard but fair (re-tier rule, Dec 17):** the answer is one an average curious adult has heard of and could reach by reasoning from the clue plus the letter blanks. No Latin genus or family names, rare species, obscure folklore creatures, or specialist jargon. Difficulty comes from clever wording, a lateral link to the theme, or a longer word, never from the answer being unknown. The same check applies to clue 4, and easy slots 1-2 must never hold an obscure answer.

---

## 6. 390 px mobile layout, touch and accessibility (Prism + Forge)

### 6.1 Layout budget at 390 × 844
| Element | Size rule |
|---|---|
| Side margins | 16 px → 358 px content width |
| Letter stones | **≥ 48 × 52 px**, gap ≥ 6 px. 6 stones per row: 6 × 48 + 5 × 6 = 318 px ≤ 358. 5 per row centred |
| Stone rows | 2 rows (5–6 each), row gap ≥ 8 px |
| Blanks | width = min(44, floor((358 − (n − 1) × 4) / n)), **never < 32 px**; n = answer length 4–10. For n = 10: (358 − 36) / 10 = 32.2 → 32 px ✔. Height ≥ 44 px |
| Action buttons | Backspace, Hint, Light: ≥ 48 px tall, Light ≥ 120 px wide |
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
| **Almanac No Ads** | **$2.99** one-off | No ads in Almanac; **unlimited hint steps 1-2**; rewarded ads stay available only if the player chooses (none needed). The Coin reveal is still 60 Coins |
| **Cinderlamp All-Access** | **$4.99/mo or $39.99/yr** (annual pre-selected, 7-day trial, $24.99 founding first year) | Everything in Almanac No Ads, plus full **Curio Archives**, unlimited **Theme Sprints**, all included themes |
| Theme packs | $1.99–$2.99 | Almanac page skins (e.g. Cathedral Glass where tokens exist) |

- Free players: full Daily Almanac every Hub day, 1 free hint step per daily (+ up to 2 rewarded, then 40 Coins per step), current Hub day only for archives.
- Coin spends: extra hint step 40 Coins; reveal 60 Coins (hub-progression §9.2).
- No interstitial ads in Almanac. Rewarded ads are opt-in, only from the Hint tap.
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
      "misses": 1, "hint_step": 0, "revealed_by": null, "pip": null }   // hint_step: 0..2; revealed_by: "misses" | "coins" | null; pip: "clean" | "hinted" | "revealed" | null
  ],
  "hint_steps_free_left": 1, "hint_steps_ad_used": 0, "hub_day": "2026-12-17",   // hub_day stored when the board is opened
  "started_at": "…", "finished_at": null
}
```
State is saved after every tap so closing the app resumes exactly.

### 8.2 Pip derivation
```
if revealed (3 misses or Coin reveal): pip = "revealed"
else if solved and hint_step == 0: pip = "clean"
else if solved: pip = "hinted"
```

### 8.3 Hub Light adapter (result record)
```jsonc
{
  "avenue_id": "almanac",
  "activity": "daily_almanac",
  "date": "2026-12-17",        // the Hub day stored when the board was opened
  "completed": true,          // all 5 clues finished AND solved >= 1, finished during Hub day D or by 03:30 local D+1 if started before 03:00 (practice otherwise)
  "solved": 5, "clean": 4, "hinted": 1, "revealed": 0,
  "wrong_guesses": 0,
  "seals": 2,                 // 0..3 per 3.3
  "pips": ["clean", "clean", "clean", "hinted", "clean"],
  "archive": false            // archive/sprint results never count for Hub Light
}
```
- Hub Light: Hub day D lit if any daily activity completed for D, including `almanac.completed` with `archive: false`.
- Full Lantern: **any 2 daily activities** completed during the same Hub day D (e.g. Daily Almanac + Daily Reflection).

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
      "category": "moonlight",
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
`almanac-90-day-bank.json` **is present** in `/workspace/hub-v1-specs/` (90 days x 5 clues = 450 clues, `pack_version` `v1.1-90day-retier` after the Dec 17 re-tier). Checked on 2026-12-17 PT:
- `reference/validate_almanac_bank.py`: **0 errors, 0 warnings** (includes the 9.3 reference validator plus the stricter 90-day rules A-K).
- The 9.3 reference validator above: **0 errors**; 9.2 #14 global duplicates: none (450 unique answers).
- Re-tier (Dec 17 PT, after Alley's playtest found a clue 5 she had to Google): obscure answers in clues 3-5, and obscure answers sitting in easy slots 1-2, were replaced with well-known answers; a few clue 5s with fine answers but easy or cryptic wording were reworded. Every changed clue has a new, checked `fact_note`. Letter banks of changed answers were rebuilt with the merger's deterministic rule. Full list: `almanac-retier-changelog.md`. Pre-retier backup: `reference/almanac-90-day-bank.pre-retier.json`.
- Editorial difficulty rule added by the re-tier: clue 5 must be **hard but fair**. The answer must be one an average curious adult has heard of and could reach from the clue plus the blanks. No Latin genus or family names, rare species, obscure folklore creatures or specialist jargon. Difficulty comes from clever wording, a lateral link to the theme, or a longer word.

---

## 10. Acceptance criteria
- **AC-A1 (loop):** A new player sees theme, "1 of 5", clue, blanks and stones on first open; tapping a stone fills the leftmost empty blank; tapping a filled player blank or Backspace returns that letter.
- **AC-A2 (submit):** Filling the last blank never checks automatically; Light is enabled only when all blanks are filled; a wrong Light costs exactly one try, returns player letters, keeps locked hint letters, shows amber outline + tries left, no red, no shake.
- **AC-A3 (tries):** After exactly 3 misses the reveal state appears; Reveal & continue records 🌑 and advances; clue 5 then ends the set.
- **AC-A4 (hint ladder):** Steps run in order per clue (1 -> 2 -> 3). Step 1 locks the answer's first letter in slot 1. Step 2 lights exactly the bank stones belonging to the answer (repeats matching letter counts, dot marker + glow) and never solves the clue by itself. Step 3 (reveal) costs 60 Coins, is offered only after steps 1 and 2, ends the clue as 🌑, and is not solved. Free allowance is 1 free step + up to 2 rewarded per daily, then 40 Coins per extra step 1-2; Almanac No Ads and All-Access have unlimited steps 1-2 but still pay 60 Coins for a reveal. Any step 1-2 on a clue makes a solved pip ✨. Unit tests: step 2 before step 1 is not offered; reveal before step 2 is not offered; resume keeps used steps without re-charging.
- **AC-A5 (completion):** Hub Light credit iff all 5 clues finished and ≥ 1 solved, for the Hub day stored when the board was opened, and the finish is during that Hub day or by 03:30 local on D+1 when the board was started before 03:00 (finish grace). A finish after 03:30 local on D+1 is practice only, with no streak, Coin, Hub Light or seal credit. Tests (local time): opened Tue 23:00 and finished Wed 02:50 -> credited to Tue; opened Wed 02:30 and finished Wed 03:20 -> credited to Tue; opened Wed 02:30 and finished Wed 03:31 -> practice; opened Wed 01:00 shows Tue's board. Archives and sprints never credit.
- **AC-A6 (seals):** Seals follow 3.3 exactly for every combination of pips and wrong guesses (unit tests: 2 solved → 0; 3 solved → 1; 5 solved with hints → 2; 5 solved, 0 hints, 0 wrong → 3; 5 solved, 0 hints, 1 wrong → 2; 4 solved + 1 Coin reveal → 1; 5 solved with one step-2 hint → 2). A Coin reveal never counts as solved.
- **AC-A7 (share):** Share text matches 3.6 and never contains answers, clues or letters; fallback string matches the format.
- **AC-A8 (seeding):** `day_index = ((N − 1) mod bank_length) + 1`; #1 → 1, #90 → 90, #91 → 1. `#N` counts Hub days (03:00 to 03:00 local), so at Wed 01:00 local the board shown is still Tuesday's #N.
- **AC-A11 (Hub day):** The Daily Almanac changes at 03:00 local; between 00:00 and 02:59 local it is still the previous Hub day; there is no "Finish yesterday" entry; free players can open only the current Hub day's daily from Curio Archives.
- **AC-A12 (content fairness):** Every clue 5 answer is a well-known word or name reachable from its clue plus the blanks; the bank passes 9.3 and `reference/validate_almanac_bank.py` with 0 errors and 0 warnings.
- **AC-A9 (content):** The validator in 9.3 returns no errors for the shipped bank.
- **AC-A10 (layout):** At 390 px every stone is ≥ 48 × 52 px and every blank ≥ 32 px for 4–10 letter answers; pip states are distinguishable in grayscale.
