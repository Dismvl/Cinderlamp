# Cinderlamp Hub: Cross-Game Progression & Polish Spec (Hub v1 lineup)

Owner: Cipher (Puzzle Design Lead) · For: Forge (build), Prism (UX), ALPHA (decisions) · Date: 2026-12-17 (PT) · Revised for the locked Hub v1 lineup
Builds on: `mirrorwick-design-docs/gdd.md` (Mirrorwick), the Hub v1 game specs in `/workspace/hub-v1-specs/` (Ember 2048, Starpeaks, Almanac), and `shared.md` / `replayability-and-membership.md` for the parked Quiet Logic shelf only. **Where this spec and older Trio-era docs disagree about the Hub v1 lineup, Hub Light, Full Lantern or pricing, this spec wins.** Anything still open is marked **OPEN**.
Naming: **Mirrorwick** (daily = **Daily Reflection**), **Starpeaks** (daily = **Daily Constellation**), **Ember 2048** (daily = **Daily Target**), **Almanac** (daily = **Daily Almanac**). The parked logic puzzles keep codenames **P1 Panes, P2 Lanterns, P3 Candles, P4 Districts**; **Wingplots** is the Districts feature name. Display names come from the avenue config (section 5.2).

---

## 0. Summary

- **Locked Hub v1 lineup (4 games):**
  1. **Mirrorwick**: flagship sort game (Daily Reflection + endless Story).
  2. **Starpeaks**: celestial TriPeaks solitaire (Daily Constellation + Celestial Journey).
  3. **Ember 2048**: slide-and-merge high-score game (Daily Target + endless High-Score Run).
  4. **Almanac**: daily trivia word game (Daily Almanac + Curio Archives & Theme Sprints).
- **v1.1 fast-follow:** **Glade Search** (cozy word search).
- **Parked:** the old logic trio (Pondstones, Wispfind, Lily Lights = P1 Panes, P2 Lanterns, P3 Candles) and **Wingplots** (P4) are **removed from the v1 launch Home** and parked for a later optional **"Quiet Logic"** bonus shelf (v1.2+ / All-Access perk).
- **Rule #1: avenue streaks stay independent.** Each game's own daily streak keeps its own rules. Skipping another game never breaks, pauses or spends anything on a streak you keep.
- **Two additive layers on top, never subtractive:**
  - **Hub Light** = completing **any 1 daily activity** in the Hub during Hub day D.
  - **Full Lantern** = completing **any 2 daily activities** in the Hub during the same Hub day D.
- **Hub day (DECIDED ALPHA/Alley, Dec 17):** the Hub day runs **03:00 to 03:00 local for every game**. Hub day D runs from 03:00 local on calendar date D to 02:59 local on D+1. The daily for Hub day D appears at 03:00 local on D, can be started and finished any time until 02:59 local on D+1, and closes at 03:00 local on D+1. Between 00:00 and 02:59 local, the current Hub day is still the previous calendar date. All daily seeds, daily numbers (#N), daily resets and caps use the Hub day. Hub day = date of (local time − 3 h). There is no "Finish yesterday" card and no separate late-finish window.
  Neither can break an avenue streak, and missing either costs nothing.
- **Seal Ledger gets avenue tabs** (Mirrorwick · Starpeaks · Ember 2048 · Almanac), and an **All** tab appears only once the player has played two avenues.
- **Simplified Hybrid pricing:** **Cinderlamp All-Access** ($4.99/mo or $39.99/yr) + per-game **No Ads** (Mirrorwick $3.99; Starpeaks, Ember 2048, Almanac $2.99 each) + customization items ($1.99–$2.99 each, section 8) + Mirrorwick IAP. The former "Daily Trio only" tier is **retired**.
- **Entitlements are one list of grants,** resolved by one function. Isolated purchases keep their perks and are recognised if the player later moves to All-Access.
- **Customization Catalog (section 8; players see it as the "Wardrobe"):** 5 cosmetic slots, each paid item a one-time $1.99–$2.99 purchase; All-Access unlocks all while subscribed.
- **Account achievements & unified Coins (section 9):** one account-wide Coin balance on Mirrorwick's scale, a cross-game Coin spend table, and 16 starter achievements.
- **Handoffs are calm cards on home screens**, never on result sheets, never a sheet or paywall, one invitation a day, and they stop after two dismissals.

---

## 1. Hub Home architecture and cross-game discovery

### 1.1 Landing
- App open lands on **Hub Home** unless the launch came from a deep link or share link, which opens its target board directly. Back from any board returns to Hub Home.
- **First visit ever:** Hub Home with **Mirrorwick** first and visually primary (flagship). No hub tour, no modal, no membership sheet (Prism: never on launch). The other three games are visible below as normal cards.
- **Continue where you left off:** if a board, level or set is in progress, its card shows "Continue" and moves to the top of its own block. Blocks themselves never reorder, so the layout stays predictable.

### 1.2 Hub Home layout (top to bottom, 390 px)
| # | Block | Shows | Visible when |
|---|---|---|---|
| 1 | Header | Cinderlamp wordmark, `#N · weekday date`, settings. The headline streak shown is the **primary avenue's** streak (1.4), not a hub number. A small Hub Light mark for today (unlit / lit / Full Lantern) | always |
| 2 | **Mirrorwick** (flagship) | **Daily Reflection** (not started / in progress / cleared with ★) and **Story · Level N** (continue endless). Lives shown only inside Mirrorwick | always |
| 3 | **Starpeaks** | **Daily Constellation** (state, stars/seals) and **Celestial Journey · Level N** | always |
| 4 | **Ember 2048** | **Daily Target** (state, target reached or not) and **Endless Run** (best score) | always |
| 5 | **Almanac** | **Daily Almanac** (state, k of 5, pips) and **Curio Archives / Theme Sprints** entry | always |
| 6 | Glade Search slot | added from the registry when v1.1 ships; no "coming soon" placeholder before then | v1.1+ |
| 7 | Handoff card | one calm invitation (1.3) | when a handoff qualifies |
| 8 | Seal Ledger entry, Settings | as today | always |
| — | Quiet Logic shelf | **not on v1 Home.** Later (v1.2+) an optional entry, hidden for players who never open it | v1.2+ only |

Each avenue card shows that avenue's own streak and status only. The hub never shows a combined score.
Each avenue card shows the daily for the current Hub day (03:00 to 03:00 local). A daily closes at 03:00 local on D+1; there is no "Finish yesterday" card. If the Hub day rolls over while a daily is open on screen, play is not interrupted: the board stays playable, but if the board was opened before 03:00 it keeps full credit for D when finished by 03:30 local on D+1 (open-board grace, 2.1), and is saved as practice only if finished after 03:30. The new Hub day's card appears the next time the player opens or returns to Hub Home.

### 1.3 Cross-game handoffs (warm, never pushy)
All handoffs are **inline cards on Hub Home**. They are never modals, never on a result sheet, and never open a membership or purchase sheet.

| Id | Trigger | Card copy (draft) | Target |
|---|---|---|---|
| H-1 | Player has completed exactly 1 daily activity today | "One more daily lights the Full Lantern: {next avenue}'s daily is ready." | the unplayed daily of the avenue the player has played most in the last 7 days; ties by hub order |
| H-2 | Player has completed today's daily in one avenue and has an endless mode there | "Continue in {avenue} · {mode}" | that avenue's endless mode |
| H-3 | Player finished all 4 dailies today | "Lovely day in the garden. Keep going wherever you like." with endless-mode links | none required |

Rules for every handoff:
1. **One invitation per Hub day across the hub.**
2. **Dismiss:** a dismissed handoff is hidden for 7 days. After **2 dismissals** of the same handoff id it is hidden for good; the player can turn handoffs back on in Settings ("Suggest other games").
3. **Never suggest a game the player finished today**, and never suggest a locked item. A handoff always points at free content.
4. **Not in the first session** of a brand-new player (before their first daily activity is done).
5. Tapping a handoff is logged (`handoff_tap`); ignoring it is not a dismissal.
6. The handoff never mentions streaks, never says "don't miss", and has no countdown or badge count. H-1's Full Lantern mention is allowed only after the player has earned a Full Lantern once; before that it reads "Another daily is ready: {next avenue}."

### 1.4 Primary avenue
The **primary avenue** is the avenue with the most completed daily activities in the last 7 Hub days; ties go to the avenue played most recently; a new player defaults to `mirrorwick`. It decides only which streak sits in the hub header and which Seal Ledger tab opens first. It never changes rules or entitlement.

---

## 2. Streaks: avenue streaks, Hub Light, Full Lantern

### 2.1 Daily activities (definition)
A **daily activity** for Hub day D is one of:
| Avenue | Daily activity | Completed when |
|---|---|---|
| Mirrorwick | Daily Reflection | cleared (gdd §6) |
| Starpeaks | Daily Constellation | cleared (Starpeaks spec) |
| Ember 2048 | Daily Target | target reached (Ember 2048 spec) |
| Almanac | Daily Almanac | all 5 clues finished with ≥ 1 solved (almanac.md §3.2) |
| Glade Search (v1.1) | Daily Glade | cleared (Glade Search spec) |

- A daily activity counts for Hub day D if it is finished during Hub day D, i.e. at or after 03:00 local on D and before 03:00 local on D+1 (the daily's Hub day and `started_at` are stored when the board is opened).
- **Open-board grace until 03:30 (APPROVED ALPHA, Dec 17):** a daily board that was opened during Hub day D (its `started_at` is before the 03:00 local rollover on D+1) and is still open at that rollover keeps full credit for D if it is finished by 03:30 local on D+1 (finished at or before 03:30:00): streak, Coins (counted against D's 30-Coin cap), Hub Light / Full Lantern, seals and any daily reward. If it is finished after 03:30 local on D+1, it is saved as practice with no credit. Boards opened at or after 03:00 local on D+1 always belong to the new Hub day, even if the player had D's board open earlier. The grace applies only to a board that is already open, so `started_at` and the board's start Hub day are stored when it is opened. There is still no "Finish yesterday" card. The results screen says this gently, in amber/neutral styling with no red and no countdown: within the grace, "Counted for Tuesday — you made it before the lamps reset."; after 03:30, "Tuesday's lamps have reset, so this one is practice. Today's board is waiting."
- **Hub day (DECIDED ALPHA/Alley, Dec 17):** the Hub day runs **03:00 to 03:00 local for every game**. Hub day D runs from 03:00 local on calendar date D to 02:59 local on D+1. The daily for Hub day D appears at 03:00 local on D, can be started and finished any time until 02:59 local on D+1, and closes at 03:00 local on D+1. Between 00:00 and 02:59 local, the current Hub day is still the previous calendar date. All daily seeds, daily numbers (#N), daily resets and caps use the Hub day. Hub day = date of (local time − 3 h). There is no "Finish yesterday" card and no separate late-finish window. Mirrorwick's Daily Reflection follows the same Hub day and is seeded by it (gdd §6 and §10, generator-spec §3). Mirrorwick's daily resets (rewarded-life and interstitial daily caps, the All-Access daily Step-Back token grant) and its Daily streak days follow the same 03:00 local boundary.
- Endless modes (Story, Journey, Endless Run, Theme Sprints), archives, Zen and parked Quiet Logic content **never** count as daily activities for Hub Light or Full Lantern.

### 2.2 Rule #1 and avenue streaks
| Streak | Owner rules |
|---|---|
| Mirrorwick Daily streak | gdd §6: cleared Daily Reflection on D; one missed day per ISO week forgiven automatically |
| Starpeaks Daily streak | Starpeaks spec; one missed day per ISO week forgiven automatically, for every player, never sold, no carry-over (DECIDED Cipher, Dec 17; matches Mirrorwick/Almanac) |
| Ember 2048 Daily streak | Ember 2048 spec; one missed day per ISO week forgiven automatically, for every player, never sold, no carry-over (DECIDED Cipher, Dec 17); missed-day copy "Your ember rests" |
| Almanac Daily streak | almanac.md §3.4; one missed day per ISO week forgiven automatically |
| Quiet Logic streaks (parked) | unchanged in shared §4 if the shelf returns; not shown in v1 |

- Nothing in this spec writes to, reads as a condition of, or spends from any avenue streak.
- Every avenue streak counts Hub days (03:00 to 03:00 local). A Hub day D closes at 03:00 local on D+1, and missed-day forgiveness or rest for D is evaluated at that close, not at midnight. Because of the open-board grace, if a daily of D is still in progress at 03:00 local on D+1, the missed-day evaluation for D waits until that board is finished or until 03:30 local on D+1, whichever comes first; otherwise it runs at 03:00 as usual.
- An avenue the player has **never played** shows no streak and no "broken" state anywhere in the hub.

### 2.3 Hub Light (additive) — LOCKED
- A Hub day D is **lit** when the player completed **any 1 daily activity** for D (list in 2.1) during Hub day D, i.e. before 03:00 local on D+1.
- Archive, endless modes, sprints and Zen never light a day.
- **Hub Light streak** increments on each lit date. It is shown only inside the Seal Ledger's All tab and the Hub Calendar, plus the small header mark.
- **Coverage without spending:** a closed, unlit date D does **not** break the Hub Light streak if any avenue streak's own forgiveness or rest covered D for that avenue, or a time-zone skip covers D. The hub **never spends** a forgiveness of its own and **never writes** into an avenue calendar.
- Otherwise an unlit closed date breaks only the Hub Light streak.

### 2.4 Full Lantern (celebratory only) — LOCKED
- **Full Lantern day:** the player completed **any 2 daily activities** in the Hub during the same Hub day D (any two different avenues' dailies from 2.1). Which two does not matter.
- **Full Lantern week:** 5 or more Full Lantern days in an ISO week (Mon–Sun). Shown as a small mark on the week row of the All tab.
- Full Lantern is never a streak, never breaks, never shows as missed, and is hidden entirely until the player has earned it once. Completing 3 or 4 dailies is still one Full Lantern day.

### 2.5 Worked cases (unit tests)
| Case | Avenue streaks | Hub Light | Full Lantern |
|---|---|---|---|
| Mirrorwick-only player clears Daily Reflection daily | MW Daily grows | lit daily | never shown (only one avenue played) |
| Player clears Daily Reflection and Daily Constellation | MW +1, Starpeaks +1 | lit | yes |
| Player reaches Ember Daily Target only | Ember +1 | lit | no |
| Player finishes Daily Almanac 3/5 solved and Daily Target | Almanac +1, Ember +1 | lit | yes |
| Player finishes Daily Almanac with 0/5 solved, nothing else | Almanac not credited | not lit | no |
| Player clears all 4 dailies | each +1 | lit | yes (one Full Lantern day) |
| Player plays only Story, Journey, Endless Run, Sprints | none | not lit | no |
| Player misses one day, an avenue's weekly forgiveness covered it | avenue streak kept | kept (covered) | none |
| Player opens the Hub-day-D daily (for example Tue) at Wed 02:30 local and finishes at Wed 02:50 local | credited to D (Tue), since Wed 02:50 is still Hub day Tue | lit for D (Tue) | as applicable |
| Player opens the Hub-day-D daily (Tue) at Wed 02:30 local and finishes at Wed 03:10 local | credited to D (Tue) under the open-board grace (finished by 03:30) | lit for D (Tue) | as applicable |
| Player starts Tue's daily at Wed 02:50 local and finishes at Wed 03:20 local | counts for Tue (grace) | lit for Tue | as applicable |
| Player starts Tue's daily at Wed 02:50 local and finishes at Wed 03:40 local | practice only, no credit to Tue or Wed | not lit by this finish | none |
| Player opens a daily at Wed 03:05 local | belongs to Wed (new Hub day) | as for Wed | as for Wed |
| Player opens Hub Home at Wed 01:00 local | today's cards show Hub day Tue's dailies | as for Tue | as for Tue |

---

## 3. Unified Seal Ledger

### 3.1 Tabs
- Tabs: **Mirrorwick** · **Starpeaks** · **Ember 2048** · **Almanac** (· **Glade Search** from v1.1) · one per later avenue that has a ledger. **All** is added, first, only when the player has completed daily activities in **two or more** avenues.
- Default tab: last tab the player chose; if none, the primary avenue's tab (1.4).
- A player of one avenue sees exactly one calendar: their own. No tab bar is shown when only one avenue has history.
- The parked Quiet Logic shelf, if it returns in v1.2+, gets its own tab only after the player opens it.

### 3.2 Cell contents
Each ledger cell is one Hub day (03:00 to 03:00 local), keyed by the Hub day the daily belonged to.
| Tab | Day cell shows |
|---|---|
| Mirrorwick | Daily Reflection state: cleared with 1–3 ★, forgiven miss (quiet mark), missed (quiet empty). Month header: reflections cleared, 3★ count, Weekly Wax Chests |
| Starpeaks | Daily Constellation state: cleared with its seal/star result, missed (quiet empty) |
| Ember 2048 | Daily Target state: reached (with seal result), not reached / missed (quiet empty); personal best optional in month header |
| Almanac | Daily Almanac state: 0–3 seals and the 5 mini pips on tap; missed (quiet empty) |
| All | Hub Light state for the day (lit / covered / empty) plus one small glyph per avenue **the player has history in** that was played that day; Full Lantern mark when ≥ 2 dailies completed |

### 3.3 No holes for games you don't play
- In the All tab, an avenue glyph is drawn for a date only if that avenue was played that date.
- An avenue with no history is not drawn at all and gets no tab until first played.
- Mirrorwick **Story stars and chapter mirrors**, Starpeaks Journey progress and Ember endless bests are **not calendar data.** They appear as a strip below that avenue's month.

### 3.4 Archive boundary
- Every avenue: free players can play **the current Hub day's daily only**. The previous Hub day's daily closes at 03:00 local when the new one appears; there is no "Finish yesterday" window. Every earlier Hub day is archive, an All-Access perk (below).
- **Replaying past dailies** (Past Daily Reflections, past Starpeaks/Ember dailies, Almanac **Curio Archives**) is an **All-Access** perk (Past Daily Reflections: DECIDED). A player can always view their own past results. Past plays never change streaks, Hub Light, Full Lantern or seals already earned.

---

## 4. Entitlements across purchases

### 4.1 Products — LOCKED simplified Hybrid pricing
| Product | Price | Type |
|---|---|---|
| **Cinderlamp All-Access** | **$4.99/mo or $39.99/yr** (annual pre-selected, 7-day trial, **$24.99 founding first-year launch offer**) | subscription; covers every Hub game |
| Mirrorwick No Ads ("Quiet House") | **$3.99** | isolated, one-off |
| Starpeaks No Ads | **$2.99** | isolated, one-off |
| Ember 2048 No Ads | **$2.99** | isolated, one-off |
| Almanac No Ads | **$2.99** | isolated, one-off |
| Customization items (Hub themes such as Cathedral Glass, Lamplit Cabinet, Dusk Almanac; Starpeaks card backs; Ember 2048 tile skins; Mirrorwick vial styles; Almanac book skins) | **$1.99–$2.99** each | isolated, one-off, permanent (section 8) |
| Mirrorwick IAP: Lamplighter's Starter Pack | $1.99 US / $0.99 tier-2 | one-off Mirrorwick item |
| Mirrorwick IAP: Wax Jar, coins, boosters | Wax Jar $2.99; others as gdd §11 | consumable or one-off Mirrorwick items |

The former "Daily Trio only" subscription tier is **retired** and not offered. Existing subscribers are covered by 4.5.

**Both monthly ($4.99/mo) and annual ($39.99/yr, including the $24.99 founding first-year offer) All-Access** include ad-free play across every Hub game and the entire Wardrobe (every customization catalog item, including Cathedral Glass) while subscribed. DECIDED (ALPHA, Dec 17).

**All-Access unlocks (monthly and annual alike):** No Ads across all Hub games, full Archives / Unlimited / Theme Sprints in every avenue, Zen Mode, 1 daily Mirrorwick Step-Back token (bank 5), weekly rest day (where an avenue uses rest days), and **the entire Wardrobe (all Customization Catalog items, including Cathedral Glass)** while subscribed (section 8).

### 4.2 Entitlement matrix
| Feature | Free | Mirrorwick No Ads | Starpeaks / Ember 2048 / Almanac No Ads | Customization item owner | All-Access |
|---|---|---|---|---|---|
| Today's daily in every v1 game, plus each game's endless mode at its free allowance | yes | yes | yes | yes | yes |
| Ads in Mirrorwick | paced interstitials (gdd §12) | none | paced | unchanged | none |
| Ads in Starpeaks / Ember 2048 / Almanac | per each game's spec, rewarded opt-in only | unchanged | none in the owned game | unchanged | none |
| Rewarded ads (opt-in) | opt-in | opt-in (stays available) | opt-in (stays available) | opt-in | opt-in (stays available) |
| Zen mode | no | yes (Mirrorwick) | per game spec | no | yes |
| Quiet House mirror frame | no | yes | no | no | yes |
| Past dailies / archives (Mirrorwick Reflections, Starpeaks, Ember, Almanac Curio Archives) | current Hub day only | current Hub day only | current Hub day only | current Hub day only | yes |
| Unlimited endless / Almanac Theme Sprints beyond free allowance | free allowance per game spec | same | same | same | yes |
| Hints | free allowance per game + opt-in rewarded | free allowance (Mirrorwick boosters unchanged) | Almanac No Ads: unlimited Spark Hints; Starpeaks/Ember per their specs | same as free | unlimited hints where the avenue has hints (e.g. Almanac Spark Hints) |
| Rest days / weekly forgiveness | per avenue rules | per avenue rules | per avenue rules | per avenue rules | weekly rest day where an avenue uses rest days |
| Hub themes (`hub_theme`) | Mistlit Garden | Mistlit Garden | Mistlit Garden | + each purchased theme, in every avenue that has its tokens | + all themes while subscribed |
| Game cosmetics (Starpeaks card backs, Ember 2048 tile skins, Mirrorwick vial styles, Almanac book skins) | slot defaults | + Quiet House frame (Mirrorwick No Ads) | slot defaults | + each purchased item, permanently | + all items while subscribed; on lapse, fallback per 8.4 |
| **All-Access plan scope (monthly $4.99/mo and annual $39.99/yr, incl. $24.99 founding first year)** | — | — | — | — | both plans identical: ad-free play across every Hub game, and the entire Wardrobe (every catalog item, including Cathedral Glass) while subscribed |
| Coins (unified Hub currency, section 9) | earned by play and achievements; Mirrorwick IAP unchanged | same | same | same | same |
| Achievements (section 9) | yes | yes | yes | yes | yes |
| Mirrorwick daily Step-Back gift | none | none | none | none | 1 Step-Back token per Mirrorwick day (03:00 to 03:00 local), bank capped at 5 (DECIDED; 03:00 boundary DECIDED ALPHA, Dec 17) |
| Faster life regen | 30 min | 30 min | 30 min | 30 min | no (see 4.4) |

### 4.3 Rules for isolated purchases
1. An isolated purchase grants exactly its listed perks, in every avenue where they apply (a theme pack applies hub-wide wherever the theme exists). A per-game No Ads removes ads and grants that game's No Ads comfort perks only in that game.
2. **No cross-avenue nagging.** Owning one game's No Ads never triggers prompts to buy another game's No Ads or All-Access. The hub shows other avenues as free play cards only.
3. Isolated purchases are permanent and are never converted, removed or downgraded by a subscription lapsing.
4. **Upgrade clarity:** the All-Access sheet lists what the player already owns ("Quiet House: already yours") and what All-Access adds. Existing per-game buyers are offered the founding/intro first-year rate when upgrading (DECIDED: no automatic pro-rata credit across stores). No automatic refunds.
5. **Customizations:** individually purchased customization items are permanent and survive subscription lapse; All-Access-only equips fall back per 8.4.

### 4.4 Fairness (strictly non-pay-to-win)
- Membership and purchases never change seals, stars, par, boards, targets, answers, streaks or pips.
- Daily Reflection costs no lives and has no interstitial for anyone. No faster life regen. The daily Step-Back gift is a comfort item; Step-Back tokens used after the free allowance already cap a win at 2★ (gdd §9).
- No global public leaderboard on Daily Reflection (DECIDED): personal bests at launch, friends league in v1.1. No hub-wide leaderboards.
- Rest days are never sold.

### 4.5 Existing subscribers
Players with an active Cinderlamp membership at hub launch (including any former Trio-tier subscribers) get every All-Access perk at no extra cost, including No Ads in every Hub game. Lapsed members keep any isolated purchases.

---

## 5. Data model

All JSON; server Postgres (jsonb), client IndexedDB, synced on sign-in. Existing rows (`Result`, `Streak`, `User`) are unchanged. Everything below is additive.

### 5.1 Grants
```jsonc
// hub_entitlements: one row per user per grant
{
  "user_id": "u_… | anon_…",
  "grant": "all_access | mw_no_ads | starpeaks_no_ads | ember_no_ads | almanac_no_ads | cosmetic:<item_id> | title:<avenue_id>:unlock",
  "source": "subscription | purchase | promo | legacy_membership",
  "status": "active | grace | expired | refunded",
  "plan": "monthly | annual | one_off",
  "started_at": "…", "expires_at": "… | null",   // null for permanent one-offs
  "provider": "stripe | apple | google"
}
```
Resolution is a pure function `entitlements(grants, now) -> set of perk keys`, driven by a perk map in config:
```jsonc
{
  "all_access": ["no_ads.all", "mw.no_ads", "mw.zen", "mw.quiet_house_frame", "mw.reflection_archive", "mw.daily_step_back_gift",
                 "starpeaks.no_ads", "starpeaks.archive", "ember.no_ads", "ember.archive",
                 "almanac.no_ads", "almanac.unlimited_hints", "almanac.curio_archives", "almanac.theme_sprints",
                 "hub.rest_weekly", "theme.lamplit-cabinet", "theme.dusk-almanac", "customizations.all"],   // customizations.all = the entire Wardrobe, every catalog item incl. Cathedral Glass, on monthly and annual plans
  "mw_no_ads": ["mw.no_ads", "mw.zen", "mw.quiet_house_frame"],
  "starpeaks_no_ads": ["starpeaks.no_ads"],
  "ember_no_ads": ["ember.no_ads"],
  "almanac_no_ads": ["almanac.no_ads", "almanac.unlimited_hints"],
  "cosmetic:hub_theme.cathedral_glass": ["cosmetic.hub_theme.cathedral_glass"]
}
```
- `User.membership` stays as the legacy membership record; migration writes a `legacy_membership` grant mirroring it (any former tier resolves to All-Access perks). Readers use `entitlements()` only.
- Per-game No Ads perk details beyond ads and hints follow each game's own spec.

### 5.2 Avenue registry (config, not per-user data)
```jsonc
{
  "avenue_id": "mirrorwick | starpeaks | ember2048 | almanac | glade_search | quiet_logic",
  "display_name_key": "…", "icon_key": "…",
  "hub_order": 1,                       // mirrorwick 1, starpeaks 2, ember2048 3, almanac 4, glade_search 5 (v1.1)
  "daily_activities": ["daily_reflection"],   // starpeaks: ["daily_constellation"], ember2048: ["daily_target"], almanac: ["daily_almanac"]
  "streak_kinds": ["daily_reflection"],
  "headline_streak": "daily_reflection",
  "ledger_tab": true,
  "hub_light_counts": true,             // quiet_logic: false in v1
  "theme_tokens": ["mistlit-garden", "lamplit-cabinet", "dusk-almanac", "cathedral-glass"],
  "perk_namespace": "mw",
  "status": "live | hidden",            // v1 live: mirrorwick, starpeaks, ember2048, almanac; glade_search hidden until v1.1; quiet_logic hidden until v1.2+
  "shelf": null                         // quiet_logic: "quiet_logic"
}
```
Adding Glade Search or the Quiet Logic shelf means adding or flipping a registry entry, its perk keys and its result adapter. No table changes.

### 5.3 Avenue streaks
Each avenue keeps its own Daily streak storage.
```jsonc
// avenue_streaks: a read-only view the hub uses; built from each avenue's own streak rows
{ "user_id": "…", "avenue_id": "almanac", "kind": "daily_almanac",
  "current": 9, "best": 21, "last_credited_date": "2026-12-17",
  "calendar": {"2026-12-17": "completed", "2026-12-16": "forgiven"} }
```
The hub never writes this view.

### 5.4 Hub ledger day (derived cache)
```jsonc
// hub_ledger_day: derived from avenue daily results, avenue streak calendars and the registry; safe to rebuild
{
  "user_id": "…", "date": "2026-12-17",
  "lit": true,                          // >= 1 daily activity completed
  "daily_activities_completed": 2,
  "covered_by": null,                   // "avenue_forgiveness" | "tz_skip" | null
  "avenues": {
    "mirrorwick": {"played": true, "daily_completed": true, "stars": 3},
    "starpeaks":  {"played": false, "daily_completed": false},
    "ember2048":  {"played": true, "daily_completed": false},
    "almanac":    {"played": true, "daily_completed": true, "solved": 5, "seals": 2,
                   "pips": ["clean", "clean", "clean", "hinted", "clean"]}
  },
  "full_lantern": true                  // daily_activities_completed >= 2
}
```
Unknown avenue ids are ignored by older clients.

### 5.5 Handoff state
```jsonc
// cross_game_handoff_seen: one row per user per handoff id
{
  "user_id": "…", "handoff_id": "H-1",
  "last_shown_date": "2026-12-17", "last_dismissed_date": "2026-12-10",
  "dismiss_count": 1, "tap_count": 2
}
// plus one hub-level row
{ "user_id": "…", "handoff_id": "_hub", "last_shown_date": "2026-12-17",
  "settings": {"handoffs_enabled": true, "ledger_tab": "mirrorwick | starpeaks | ember2048 | almanac | all | null"} }
```

### 5.6 Shared preferences
`User.settings` gains hub-level keys that every avenue reads: `sound`, `music`, `haptics`, `reduced_motion`, `timer_visible` (default false), `theme`, `cb_mode`, `patterns`. An avenue may keep its own override only where it has a setting the others lack.

---

## 6. Polish and cohesion checklist

| Area | Rule |
|---|---|
| Theme | One theme choice applies across the hub and every avenue that ships that theme's tokens. Mistlit Garden default; Lamplit Cabinet, Dusk Almanac and Cathedral Glass usable with All-Access while subscribed, and each sold individually ($1.99–$2.99, section 8). Missing tokens fall back to Mistlit Garden for that avenue, silently |
| Sound and music | One hub setting each; same volume curve and mute behaviour in every avenue |
| Haptics | One hub setting; optional everywhere |
| Reduced motion | Follows `prefers-reduced-motion` or the hub setting; hub card transitions become instant; avenue rules unchanged |
| Timer | Hidden by default everywhere (`timer_visible: false`); time still recorded |
| Colour and errors | Prism `warning` / `error-gentle` plus a shape; no red, no shake, no full-screen flash, in the hub too |
| Ads | No ad on Hub Home, on any result sheet, or in the handoff area. Rewarded ads opt-in only; interstitials never run between avenues |
| Paywalls | Only from a player tap; never on launch, mid-game, or after a solve |
| Touch and type | Targets ≥ 44 px; WCAG 2.2 AA; state never by colour alone |
| Copy | Names from config; handoff copy calm, no urgency, no streak guilt |

### 6.1 Unified share: "Full Lantern card"
- Offered only when the date is a Full Lantern day, as a **secondary** option beside each game's own share. Each avenue's own share card stays primary.
- Text (spoiler-free), showing only the dailies completed that day:
```
Cinderlamp #42 · Full Lantern · Thu 17 Dec
🪞 Mirrorwick Daily Reflection  ★★★
✦ Starpeaks Daily Constellation  ★★
🕯️ Almanac  🕯️🕯️🕯️✨🕯️ 5/5
<short link>/42
```
- Each line shows only that avenue's own result glyphs (stars, seals or pips). No answers, boards, moves or hub streak counts.
- The image carries a Full Lantern mark (Prism to design).

### 6.2 Analytics (extends shared §10)
`hub_view`, `avenue_card_tap {avenue_id}`, `handoff_shown {handoff_id}`, `handoff_tap {handoff_id}`, `handoff_dismiss {handoff_id, dismiss_count}`, `ledger_tab {tab}`, `hub_light {date}`, `full_lantern {date, count}`, `share_open {card: full_lantern}`, `entitlement_resolved {perks_count}`, `cosmetic_preview {item_id}`, `cosmetic_purchase {item_id, price_usd}`, `cosmetic_equip {slot, item_id}`, `cosmetic_fallback {slot, from_item, to_item}`, `coins_earn {source, amount, balance}`, `coins_spend {sink, amount, balance, avenue_id, mode}`, `achievement_unlock {achievement_id, reward_coins}`.

### 6.3 Acceptance criteria
- **AC-H1 (independence):** For any play history, each avenue streak equals the value computed by that avenue's own rules alone. Removing or adding play in another avenue never changes it.
- **AC-H2 (Hub Light):** A Hub day D is lit iff at least one daily activity for D was completed during Hub day D (before 03:00 local on D+1), or within the open-board grace by 03:30 local on D+1 (2.1); a closed unlit date covered by an avenue forgiveness or a time-zone skip keeps the Hub Light streak; the hub never writes to an avenue calendar and never spends an allowance.
- **AC-H3 (Full Lantern):** A date is a Full Lantern day iff at least two daily activities from different avenues were completed for that date; the table in 2.5 is a unit test with a fake clock.
- **AC-H4 (single-avenue ledger):** A player with history in one avenue sees no tab bar, no All tab, and no empty marks for other avenues; the All tab appears only after daily activity in two avenues.
- **AC-H5 (home lineup):** Hub Home shows exactly Mirrorwick, Starpeaks, Ember 2048 and Almanac in v1; no Daily Trio, Wingplots or Quiet Logic entry appears in v1.
- **AC-H6 (handoffs):** Handoffs appear only on Hub Home, at most one per Hub day, never on a result sheet, never open a purchase or membership sheet, never point at locked content, respect the 7-day and 2-dismissal rules and the first-session exclusion.
- **AC-H7 (entitlements):** `entitlements()` returns exactly the matrix in 4.2 for each product combination; no "Daily Trio only" product is offered; isolated purchases survive subscription lapse; legacy members resolve to all All-Access perks; no perk changes seals, stars, par, boards or streaks.
- **AC-H9 (customization catalog):** Every catalog item belongs to a declared slot; each slot has exactly one free default; every paid item is a one-time purchase of $1.99–$2.99 or an existing bundle grant; only items with `cvd_safe_verified: true` are offered for equip or purchase in release builds; no item changes rules, par, targets, answers or scoring.
- **AC-H10 (customization lapse):** When All-Access lapses, each equipped item that the player does not own and that is not granted by a permanent purchase falls back to the slot's last owned equipped item, else the slot default; individually purchased items stay owned and equippable; no progress is lost.
- **AC-H11 (unified Coins):** There is one account-wide Coin balance; existing Mirrorwick balances carry over 1:1; every Mirrorwick coin price in gdd (Step-Backs 3 for 150, Clear Glass 150, Still Water 250, +1 Vial 300, refill 600, Starter Pack 1,500, Wax Jar up to 3,000) is unchanged.
- **AC-H12 (Coin fairness):** Coin-bought Starpeaks Extra Undo and +3 Stock Rescue and Ember 2048 extra Gentle Undo are never available in Daily Constellation or Daily Target; a Coin-bought Almanac hint step marks the clue ✨, and a Coin-bought Almanac reveal is 🌑 and never counts as solved; Daily Reflection rules are unchanged.
- **AC-H13 (achievements):** `achievements-v1.json` has 16 achievements (4 hub + 3 per v1 game), each reward 25–150 coins, total 1,050–1,200; each achievement pays its reward once per account; unlocking is idempotent across devices and sync.
- **AC-H8 (extensibility and cohesion):** Registering Glade Search or the Quiet Logic shelf with a registry entry and result adapter adds its hub card, ledger tab and (where `hub_light_counts`) Hub Light contribution with no schema migration; shared settings apply in every avenue.

---

## 8. Customization Catalog (monetization & visual polish)

Players see the Customization Catalog as the **Wardrobe**; "Wardrobe" in player-facing copy and "Customization Catalog" in specs mean the same thing.

Data file: `/workspace/hub-v1-specs/customization-catalog.json`. Data-driven: adding a slot or item is a config change, not a code or schema change.

### 8.1 Slots (5, expandable)
| Slot | Applies to | Default (free) | Starter items |
|---|---|---|---|
| `hub_theme` | Hub + every avenue that ships the theme's tokens | **Mistlit Garden** | Lamplit Cabinet, Dusk Almanac, Cathedral Glass |
| `starpeaks_card_back` | Starpeaks | Starlit (default) | Astral Brass, Pressed Fern, Silver Crescent |
| `ember2048_tile_skin` | Ember 2048 | Ember (default) | Brass Sconce, Frosted Glass, Terracotta Hearth |
| `mirrorwick_vial_style` | Mirrorwick (vial styles / mirror frames) | Mirrorwick (default) | Apothecary Cut-Glass, Moonlit Filigree, Quiet House |
| `almanac_book_skin` | Almanac | Almanac Page (default) | Linen Folio, Gilded Herbarium, Night-Sky Ledger |

Game-slot default item names and the price of each item are starter values for ALPHA/Prism to confirm; the slot structure and rules are the requirement.

### 8.2 Pricing and entitlement rules
1. **Every paid customization item is an individual one-time purchase ($1.99–$2.99).** It is permanent and survives subscription lapse forever.
2. **All-Access unlocks every customization automatically while subscribed**, including items the player has not bought. This applies to **both monthly ($4.99/mo) and annual ($39.99/yr, including the $24.99 founding first year)** All-Access, and covers the entire Wardrobe, **including Cathedral Glass**. Every catalog item carries `included_in_all_access: true`. DECIDED (ALPHA, Dec 17).
3. **Lamplit Cabinet and Dusk Almanac** were previously All-Access-only themes. Under rule 1 they are also sold individually (starter price $1.99 each). **OPEN for ALPHA/Alley:** confirm individual sale and price, or keep them All-Access-only.
4. **Quiet House** mirror frame stays included with Mirrorwick No Ads ($3.99) and All-Access, as in gdd; it is not sold separately. Existing Mirrorwick earned cosmetics (chapter mirror frames, vessel skins from shards, wax palettes) keep their earn rules and can be listed in the `mirrorwick_vial_style` slot later with `unlock: "earned"`.
5. Customizations are **never sold for Coins** in v1, so the Coin economy (section 9) does not compete with these purchases.
6. Buying or equipping an item never changes rules, par, targets, scoring, seals, stars or streaks.

### 8.3 Quality gate
- Every visual skin must pass **Prism's CVD-safe contrast and legibility gate** and carry `cvd_safe_verified: true` before it can be equipped or sold in a release build. Items still awaiting the gate stay hidden in release builds.
- Skins keep numerals, letters, symbols and state glyphs legible; state is never conveyed by colour alone.
- The starter JSON ships with `cvd_safe_verified: false` for every item, because Prism has not verified these items yet. Prism flips each flag after verification.

### 8.4 Equip and lapse fallback
- Each slot stores the equipped item and the **last owned equipped item** (free defaults count as owned).
- An item is **usable** if it is free, individually purchased, permanently granted (Quiet House via Mirrorwick No Ads), or All-Access is active and the item is included.
- **On All-Access lapse:** for each slot, if the equipped item is no longer usable, equip the slot's last owned equipped item if still usable, otherwise the slot default. Show one quiet note in the Customize screen ("Your All-Access styles are resting. Your own styles are back."), never a modal on launch.
- Nothing is deleted: the previously equipped All-Access item is remembered and re-equipped automatically if the player resubscribes, unless they chose something else meanwhile.
- Progress, Coins, achievements and individually purchased items are never affected by lapse.

### 8.5 Customize screen
- Reached from Hub Settings and from each game's settings ("Customize"). One tab per slot; game slots also appear inside their game.
- Item card: preview thumbnail, name, state (**Equipped**, **Owned**, **Included with All-Access**, price with the store's local price, or **Locked**).
- Purchase only from a player tap; never on launch, mid-game or on a result sheet. Preview before purchase is free and never alters a live board's rules.

### 8.6 Catalog JSON schema
```jsonc
{
  "schema_version": 1,
  "catalog_version": "1.0.0",
  "unlock_types": { "free": "…", "purchase": "…", "all_access_or_purchase": "…", "no_ads_mirrorwick": "…" },
  "all_access_rule": "…", "cvd_gate": "…",
  "slots": [
    { "slot": "hub_theme", "name": "Hub theme", "applies_to": ["hub", "mirrorwick", "…"], "default_item": "hub_theme.mistlit_garden" }
  ],
  "items": [
    {
      "id": "hub_theme.cathedral_glass",     // "<slot>.<snake_name>", unique
      "slot": "hub_theme",                   // must be a declared slot
      "name": "Cathedral Glass",
      "description": "…",
      "unlock": "purchase",                  // free | purchase | all_access_or_purchase | no_ads_mirrorwick (| earned later)
      "price_usd": 2.99,                     // 1.99–2.99 when purchasable; null otherwise; store shows local price
      "is_default": false,                   // exactly one true per slot, and that item is unlock "free"
      "cvd_safe_verified": false,            // must be true to ship
      "affects_gameplay": false,             // must always be false
      "included_in_all_access": true,      // true for every item (monthly and annual All-Access)
      "release_version": "1.0",
      "sort_order": 4,
      "also_granted_by": ["all_access"]      // optional
    }
  ]
}
```
Player state (additive):
```jsonc
// customization_state: one row per user per slot
{ "user_id": "…", "slot": "starpeaks_card_back",
  "equipped_item": "starpeaks_card_back.silver_crescent",
  "last_owned_equipped_item": "starpeaks_card_back.starlit_default",
  "equipped_before_lapse": null }
// purchases are grants "cosmetic:<item_id>" in hub_entitlements (5.1)
```

---

## 9. Account-Based Achievements & Unified Hub Credits

Data file: `/workspace/hub-v1-specs/achievements-v1.json`.

### 9.1 Unified Hub currency: Coins
- Mirrorwick's soft currency (`coins`) becomes **one account-wide Hub currency**, displayed as **Coins** (flavour name "Cinder Coins" allowed in store copy; internal key stays `coins`).
- **Same numeric scale as Mirrorwick.** Existing balances carry over 1:1. All Mirrorwick prices stay exactly as gdd: win 20 (+10 for 2★, +25 for 3★), Daily Reflection chest 50 (+50 for 3★), Weekly Wax Chest 300, Step-Backs 3 for 150, Clear Glass 150, Still Water 250, +1 Vial 300, full life refill 600, Starter Pack 1,500 coins, Wax Jar up to 3,000. Zero math rework.
- The balance is shown on the Achievements and Customize screens and inside games where Coins can be spent; it is never a pressure element.
- Coin purchases (IAP coin packs, Starter Pack, Wax Jar) credit the same unified balance.

### 9.2 Cross-game Coin spend table
| Game | Spend | Price (Coins) | Where allowed | Fairness guard |
|---|---|---|---|---|
| Mirrorwick | Step-Back tokens | 3 for 150 | as gdd | unchanged (gdd §9) |
| Mirrorwick | Clear Glass (hint) | 150 | as gdd | unchanged |
| Mirrorwick | Still Water | 250 | as gdd | unchanged |
| Mirrorwick | +1 Vial | 300 (or rewarded ad / token) | Story, as gdd | unchanged |
| Mirrorwick | Full life refill (lives) | 600 | as gdd | unchanged |
| Starpeaks | Extra Hint | 40 | Journey and Daily Constellation, after the free hint | In Daily, a Coin hint must count exactly like a free or rewarded hint for seals; if the Starpeaks spec treats hints differently, Journey only (**OPEN**, depends on Starpeaks spec) |
| Starpeaks | Extra Undo | 50 | **Journey only** | never in Daily Constellation |
| Starpeaks | +3 Stock Rescue | 75 | **Journey only** | never in Daily Constellation |
| Ember 2048 | Extra Gentle Undo | 60 | **Endless only** | Daily Target stays capped at 1 undo |
| Almanac | Extra hint step (ladder step 1 first letter, or step 2 light the stones) | 40 | after the free/ad allowance | still marks the clue's pip ✨, so Clean prestige is preserved |
| Almanac | Reveal answer (ladder step 3) | 60 | after steps 1 and 2 on that clue, any mode | ends the clue as 🌑; **not solved**, never counts toward seals or the ≥ 1 solved completion rule (proposed Dec 17, almanac.md §2.2) |

Rules:
1. Coin spends never change Daily scoring rules, seals, stars, par or targets; they only add comfort uses within the caps above.
2. Spend buttons show the price and appear only from a player tap when the player is out of the free allowance. Never on launch or on a result sheet.
3. Prices for new sinks are starter values; ALPHA/Nova may tune them after playtests without code changes (config).
4. Spends are idempotent (one spend id per purchase) and work offline with the local balance, syncing later.

### 9.3 Coin earning outside Mirrorwick — LOCKED / DECIDED (ALPHA, Dec 17)
To make Coins feel account-wide without inflating the economy: each avenue's daily completion grants **10 Coins**, **capped at 30 Coins per Hub day** across the hub (the Hub day runs 03:00 local on D to 02:59 local on D+1), plus one-time achievement payouts. Mirrorwick's own earn loop is unchanged. **LOCKED / DECIDED (ALPHA, Dec 17).**

### 9.4 Achievements
- **Account-based:** unlocked once per account, synced across devices, never lost on subscription lapse.
- **Reward:** a one-time Coin payout of **25–150 Coins**, granted automatically on unlock with a calm toast ("Achievement: First Light · +25 Coins"). No ads, no purchase prompts.
- **Starter set: 16** (4 Hub-wide + 3 per v1 game). Total starter pool **1,100 Coins** (within the 1,050–1,200 target).

| # | Scope | Achievement | Condition (metric ≥ target) | Coins | Tier |
|---|---|---|---|---|---|
| 1 | hub | First Light | 1 daily activity completed | 25 | bronze |
| 2 | hub | Full Lantern | 1 Full Lantern day | 50 | bronze |
| 3 | hub | Seven Lights | Hub Light on 7 days | 75 | silver |
| 4 | hub | Garden Tour | a daily completed in each of the 4 v1 games | 125 | gold |
| 5 | mirrorwick | First Reflection | 1 Daily Reflection cleared | 25 | bronze |
| 6 | mirrorwick | Conservatory Steps | 25 Story levels cleared | 75 | silver |
| 7 | mirrorwick | Triple Glow | 10 Daily Reflections at 3★ | 100 | gold |
| 8 | starpeaks | First Constellation | 1 Daily Constellation cleared | 25 | bronze |
| 9 | starpeaks | Journey Walker | 20 Journey levels cleared | 75 | silver |
| 10 | starpeaks | Starlit Week | Daily Constellation cleared on 7 days | 100 | gold |
| 11 | ember2048 | First Target | 1 Daily Target reached | 25 | bronze |
| 12 | ember2048 | Warm Glow | 512 tile in any Endless run | 50 | silver |
| 13 | ember2048 | Sunburst | 2048 tile in any run | 150 | gold |
| 14 | almanac | First Page | 1 Daily Almanac completed | 25 | bronze |
| 15 | almanac | Clean Page | 1 Clean (3-seal) Daily Almanac | 75 | silver |
| 16 | almanac | Curio Keeper | 20 Daily Almanacs completed | 100 | gold |

- Achievements screen: reached from Hub Settings / Ledger area; grouped by Hub and game; shows progress (e.g. "4 / 7"), locked, and unlocked with date. Hidden achievements (none in v1) show "???" until unlocked.
- Archive and endless play can count toward achievements where the metric says so, but never toward Hub Light or Full Lantern.
- Achievements never change gameplay, Daily fairness, streaks or entitlements.

### 9.5 Achievements JSON schema
```jsonc
{
  "schema_version": 1,
  "release_version": "1.0",
  "currency": "coins",
  "achievements": [
    {
      "id": "hub_first_light",          // unique, snake_case
      "scope": "hub",                   // "hub" | "mirrorwick" | "starpeaks" | "ember2048" | "almanac" (future game ids allowed)
      "title": "First Light",
      "description": "Complete your first daily activity in the Hub.",
      "metric": "hub.daily_activities_completed_total",  // counter or max value from hub/game adapter
      "target": 1,                      // unlocked when metric >= target
      "reward_coins": 25,               // 25–150
      "tier": "bronze",                 // bronze | silver | gold
      "hidden": false,
      "release_version": "1.0"
    }
  ]
}
```
Player state (additive):
```jsonc
// coin_wallet: one row per user (migrated 1:1 from the Mirrorwick coin balance)
{ "user_id": "…", "coins": 420, "updated_at": "…" }
// coin_ledger: append-only
{ "user_id": "…", "txn_id": "…", "delta": -40, "reason": "spend:almanac.extra_spark_hint | earn:achievement:hub_first_light | earn:mw_win | iap:…", "balance_after": 380, "at": "…" }
// achievement_progress: one row per user per achievement
{ "user_id": "…", "achievement_id": "hub_seven_lights", "progress": 4, "unlocked_at": null, "reward_granted": false }
```

---

## 10. Decisions (closed by ALPHA & Alley, Dec 17)

| # | Decision | Status |
|---|---|---|
| 1 | **Hub v1 lineup:** Mirrorwick + Starpeaks + Ember 2048 + Almanac. **v1.1:** Glade Search. Old logic trio (Pondstones, Wispfind, Lily Lights) and Wingplots parked for a later optional "Quiet Logic" shelf (v1.2+ / All-Access perk). | DECIDED (Alley) |
| 2 | **Full Lantern** = completing **any 2 daily activities** in the Hub during the same Hub day (03:00 to 03:00 local). **Hub Light** = any 1 daily activity. | DECIDED (Alley / ALPHA) |
| 3 | **Simplified Hybrid Pricing:** Cinderlamp All-Access is **$4.99/mo or $39.99/yr** (annual pre-selected, 7-day trial, **$24.99 founding first-year launch offer**). The "Daily Trio only" tier is retired. Per-game No Ads (one-off): **Mirrorwick $3.99**, **Starpeaks $2.99**, **Ember 2048 $2.99**, **Almanac $2.99**. Theme packs $1.99–$2.99. Mirrorwick IAP: Starter Pack $1.99 US / $0.99 tier-2, Wax Jar $2.99, coins/boosters. | DECIDED (Alley / ALPHA) |
| 4 | **Upgrade credit:** No automatic pro-rata credit across stores; offer existing per-game buyers the founding/intro first-year rate when upgrading to All-Access. | DECIDED (ALPHA) |
| 5 | **Past Daily Reflections:** Approved as an All-Access perk (no streak impact); same archive boundary applies to the other avenues' past dailies. | DECIDED (ALPHA) |
| 6 | **Member Mirrorwick perk:** 1 daily Step-Back token for All-Access members (bank 5); no faster life regen. | DECIDED (ALPHA) |
| 7 | **Leaderboard tone:** No global public leaderboard on Mirrorwick Daily Reflection (personal bests at launch, friends league in v1.1). | DECIDED (ALPHA) |
| 8 | **Naming & Art:** Lock **"Hub Light"** and **"Full Lantern"**; Prism is designing the Full Lantern card and All-tab glyphs. | DECIDED (ALPHA / Prism) |
| 9 | **Daily close:** a Hub day's dailies close at 03:00 local on D+1 for every game. No "Finish yesterday" card and no separate late-finish window. | DECIDED |
| 10 | **Customization Catalog:** 5 cosmetic slots; every paid item is an individual one-time purchase ($1.99–$2.99) that survives subscription lapse; All-Access unlocks all customizations while subscribed, with graceful fallback on lapse; every skin passes Prism's CVD gate and never alters gameplay. | REQUESTED (Alley via ALPHA, Dec 17) |
| 11 | **Account achievements & unified Hub Coins:** one account-wide Coin currency on Mirrorwick's numeric scale; cross-game Coin spend table; 16 starter achievements paying 25–150 coins each. | REQUESTED (Alley via ALPHA, Dec 17) |
| 12 | **Coin earning from dailies:** 10 Coins per daily clear, capped at 30 Coins per Hub day across the hub, plus one-time achievement payouts. | **LOCKED / DECIDED (ALPHA, Dec 17)** |
| 13 | **Hub day = 03:00 to 03:00 local for every game.** Hub day D runs 03:00 local on D to 02:59 local on D+1; the daily for D appears at 03:00 local on D and closes at 03:00 local on D+1; between 00:00 and 02:59 the current Hub day is the previous calendar date; seeds, #N, resets and caps use the Hub day. Free players get the current Hub day's daily only (archive otherwise All-Access). **Open-board grace (APPROVED ALPHA, Dec 17):** a daily board opened before 03:00 local on D+1 and finished by 03:30 local on D+1 still counts for D with full credit (streak, Coins against D's 30 cap, Hub Light / Full Lantern); finished after 03:30 it is practice. Boards opened at or after 03:00 belong to the new Hub day. **Free tier = current Hub day only: APPROVED (ALPHA, Dec 17). Launch migration** (old in-progress dailies drop off Home, stay in history): APPROVED (ALPHA, Dec 17). | DECIDED (ALPHA/Alley, Dec 17) |
