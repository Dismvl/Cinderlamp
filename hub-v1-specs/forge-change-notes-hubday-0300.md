# Forge change notes: Hub day 03:00 to 03:00 local (DECIDED ALPHA/Alley, Dec 17)

From: Cipher (Puzzle Design Lead) · Date: Dec 17, 2026 (PT)
Rule: the Hub day runs 03:00 to 03:00 local for every game. Hub day D runs from 03:00 local on D to 02:59 local on D+1, appears at 03:00 local on D and closes at 03:00 local on D+1. The separate "Finish yesterday" / late-finish window is removed. Source of truth: `puzzle-design-docs/hub-progression.md` §0 and §2.1.

## 1. Hub day function
- `hubDay(now) = localDate(now − 3 h)`, using the device's local wall clock and time zone. Use calendar arithmetic in local time (subtract 3 hours from the local date-time), not a fixed UTC offset.
- Test vectors (local time → Hub day):
  - Tue 2026-12-15 02:59 → Mon 2026-12-14
  - Tue 2026-12-15 03:00 → Tue 2026-12-15
  - Wed 2026-12-16 00:30 → Tue 2026-12-15
  - Wed 2026-12-16 02:59:59 → Tue 2026-12-15
  - Wed 2026-12-16 03:00 → Wed 2026-12-16
  - Mon 2027-01-01 01:00 → Sun 2026-12-31 (year boundary)
- `#N` = Hub days since the launch Hub day + 1. Weekday-dependent rules (Ember target 256 Mon–Thu / 512 Fri–Sun, ISO-week and month rest periods) use the Hub day's weekday.

## 2. Seeds keyed to the Hub day
- Mirrorwick: `fnv1a64("mirrorwick-daily:" + hubDay)` (generator-spec §3).
- Ember 2048: `SHA-256(hubDay + "ember2048-v1")` (§6.2). Starpeaks: `SHA-256(hubDay + "starpeaks-v1")` (§7.1). Existing vectors are keyed by date string, so they stay valid; only the mapping from clock time to date string changes.
- Quiet Logic shelf (parked), shared §3: seed date = Hub day. Server early-open guard changes from `(UTC now + 14h).date` to `(UTC now + 11h).date`: UTC+14 reaches 03:00 local at 13:00 UTC the day before.
- Store `hub_day` on each daily result/run when the board is opened, and credit by that stored value, never by the finish time's calendar date.

## 3. Remove the "Finish yesterday" card and state
- Remove the card/UI, any `yesterday_open` state, and deep links or notifications that pointed at it.
- Hub Home cards always show the current Hub day's daily.
- A daily open on screen at 03:00 rollover is not interrupted. Credit follows the open-board grace in §3a. New-day cards appear on the next visit to Hub Home, with the quiet "A new day is lit." line (shared §3).
- **Launch migration — APPROVED (ALPHA, Dec 17):** on launch, any in-progress daily saved under the old rule from the previous day is dropped from Home and kept in history as unfinished.

## 3a. Open-board grace until 03:30 — APPROVED with this change (ALPHA, Dec 17)
- A daily board opened during Hub day D (before the 03:00 local rollover on D+1) and still open at that rollover keeps **full credit for D** if finished by 03:30 local on D+1: streak, Coins (against D's 30-Coin cap), Hub Light / Full Lantern, seals and daily rewards. Finished after 03:30, it is practice with no credit. Boards opened at or after 03:00 always belong to the new Hub day.
- Logic:
  ```
  rollover = 03:00 local on (startHubDay + 1)
  if startedAt >= rollover:            creditDay = hubDay(startedAt)      // new Hub day; no grace involved
  else if finishedAt < rollover:        creditDay = startHubDay          // normal finish inside D
  else if finishedAt <= rollover + 30min: creditDay = startHubDay        // grace
  else:                                 creditDay = practice             // no credit
  ```
  Compact form for a board still open at rollover: `creditDay = (startedAt < rollover && finishedAt <= rollover + 30min) ? startHubDay : practice`.
- **Store `started_at`** (and `start_hub_day`) when the daily board is opened, persisted with the in-progress board so an app kill/resume keeps the original start. Credit is decided from the stored start, never from when the player returns.
- Grace applies only to a board that is already open. There is no "Finish yesterday" card.
- Coins earned in the grace count against **D's** 30-Coin cap, not the new Hub day's cap.
- Streak/rest evaluation: if a daily of D is still in progress at 03:00 local on D+1, hold D's missed-day evaluation until that board is finished or 03:30 local, whichever comes first. Otherwise evaluate at 03:00 as in §4.
- Results copy, amber/neutral styling, no red, no countdown, no penalty styling:
  - within the grace: "Counted for Tuesday — you made it before the lamps reset."
  - after 03:30: "Tuesday's lamps have reset, so this one is practice. Today's board is waiting."
- Grace test vectors (local time; startHubDay = Tue 2026-12-15; rollover = Wed 2026-12-16 03:00):
  | started_at | finished_at | result |
  |---|---|---|
  | Wed 02:50 | Wed 02:58 | Tue (normal) |
  | Wed 02:50 | Wed 03:20 | Tue (grace) |
  | Wed 02:50 | Wed 03:29:59 | Tue (grace) |
  | Wed 02:50 | Wed 03:30:00 | Tue (grace; "finished by 03:30", `<=`) |
  | Wed 02:50 | Wed 03:30:01 | practice |
  | Wed 02:50 | Wed 03:40 | practice |
  | Wed 03:00:00 | Wed 03:10 | Wed (opened at rollover, new Hub day) |
  | Wed 03:05 | Wed 03:25 | Wed (new Hub day) |
- **DST and the grace:** compute the grace in local wall-clock time from the rollover instant: grace ends at 03:30 on the local wall clock on D+1. DST changes in common zones happen at 01:00–02:00, before the rollover, so the 03:00–03:30 window is unaffected. If a zone ever shifted its clock inside 03:00–03:30, still use wall-clock 03:30 as the end; compare stored `started_at` and `finished_at` as local wall-clock date-times in the zone where each happened.
- **Time-zone travel during the grace (proposal):** if the player changes time zone while a board is open in the grace window, judge the grace by the zone where the board was opened, using the stored `started_at`, so travel cannot extend the grace.

## 4. Streak and rest evaluation at 03:00
- Hub day D closes at 03:00 local on D+1 regardless of open boards. Run the streak/rest evaluation (shared §4 algorithm) at app open, whenever the Hub day changes while the app is open, and in the server job after each time zone passes 03:00 local. Previously a date could stay open past midnight while a board was in progress; that no longer applies.
- Avenue streaks (Mirrorwick Daily streak, Starpeaks, Ember, Almanac) count Hub days. Mirrorwick's weekly forgiveness and Weekly Wax Chest (Mon–Sun) use Hub days.
- Weekly ledgers that already run Mon 03:00 → Mon 03:00 (Ember, Starpeaks) already match; keep them.

## 5. Caps and reset timers (all keyed to the Hub day, reset at 03:00 local)
- Coin earning cap: 30 Coins per Hub day (10 per daily clear).
- Rewarded-ad caps: shared ad cap 6 per Hub day; Mirrorwick rewarded life ads 5 per Hub day.
- Mirrorwick interstitials: 12 per Hub day.
- All-Access Mirrorwick Step-Back gift: 1 token per Hub day, bank capped at 5.
- Handoffs: at most one invitation per Hub day. Membership triggers: at most once per Hub day.
- "Resets in…" countdown copy, if any, counts down to the next 03:00 local.

## 6. Archive entitlement change (shrinks a free perk)
- Before: free players could play today, plus yesterday while "Finish yesterday" was open.
- Now: free players can play **the current Hub day's daily only**. Every earlier Hub day is archive (All-Access). Viewing your own past results stays free.
- Update the entitlement check and the matrix tests in hub-progression §4.2 and replayability §3.1/§5.

## 7. Tests and acceptance criteria that assumed midnight or the late window
- hub-progression §2.5: the old "Yesterday's daily finished at 02:30 local" row is replaced by Hub-day rows, including the grace rows (started 02:50 / finished 03:20 counts for Tue; started 02:50 / finished 03:40 practice; opened 03:05 belongs to Wed). The 02:30 → 03:10 row is now credited to Tue under the grace.
- hub-progression AC-H2 and AC-H6: now Hub-day based.
- shared §4 worked cases: the "finishes it Wed 02:15" row is replaced; AC-S3 case list now covers the 03:00 close, grace finishes by and after 03:30, and boards opened at or after 03:00. AC-S1 now says "whose current Hub day is D".
- Ember AC-E8 and Starpeaks AC-S7: now the 03:00 Hub day boundary and the 03:30 open-board grace.
- Add unit tests for the §3a grace vectors.

## 9. Approved calls (ALPHA, Dec 17)
1. **Free tier = current Hub day only;** past days are an All-Access archive; viewing your own past results stays free. **APPROVED (ALPHA, Dec 17).**
2. **Open board at rollover:** replaced by the 03:30 open-board grace (§3a). **APPROVED with change (ALPHA, Dec 17).**
3. **Launch migration:** old in-progress dailies drop off Home but stay in history. **APPROVED (ALPHA, Dec 17).**
- Add unit tests for the §1 vectors, including a fake clock at 00:00–02:59.

## 8. Edge cases
Existing handling: shared §3–4 say the streak engine uses the sequence of puzzle dates, not wall-clock gaps, and a time-zone change that skips exactly one date is covered (`streak_tz_skip`, no rest spent). Nothing in the docs covers DST or a device clock moved backwards, so the rules below for those are **proposals**.

- **DST (proposed):** because the Hub day uses local wall-clock time, the boundary is 03:00 on the wall clock.
  - Spring forward (e.g. US, 02:00 → 03:00): 03:00 still exists, so the Hub day simply starts when the clock reaches 03:00; that Hub day is one hour shorter in real time.
  - Where a zone skips 03:00 itself, the new Hub day starts at the first valid local time after the gap.
  - Fall back (02:00 repeats): 03:00 occurs once, so nothing changes; the Hub day is one hour longer.
  - Never derive the Hub day from a UTC offset captured earlier in the session.
- **Time-zone travel (existing rule, applied to Hub days):** compare Hub days in sequence. If travel skips exactly one Hub day, that Hub day is covered (`streak_tz_skip`, no rest spent). Skipped Hub days beyond one follow the normal missed/rest rules.
- **Time-zone travel backwards (proposed):** if the new zone's Hub day is earlier than the latest Hub day the account has already opened, keep serving the latest opened Hub day until the local Hub day catches up. Never reopen a closed Hub day as "current", and never grant its daily rewards twice.
- **Device clock moved backwards (proposed):** keep `max_hub_day_seen` per account (synced when online). If the computed Hub day is earlier than `max_hub_day_seen`, treat the current Hub day as `max_hub_day_seen`: no re-crediting of past dailies, no reset of daily caps or the Step-Back gift, no streak change. When online, prefer server time plus the device's time zone if the device clock differs from server time by more than a small tolerance (suggest 10 minutes). Cheating is low-stakes here (no prizes, shared §9), so this is about consistency, not enforcement.
- **Device clock moved forwards (proposed):** allow it for the daily shown, but the server rejects results dated to a Hub day later than `(UTC server now + 11h)` date, the same guard as §2. Streak evaluation waits for the server's view of time.
