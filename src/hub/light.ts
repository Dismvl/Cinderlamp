import { detectTzSkips, evaluateStreaks } from "../core/streaks";
import { dateRange } from "../core/streaks";
import { addDays, daysBetween, isoWeek } from "../core/time";
import type { AvenueId } from "./avenues";
import { AVENUES } from "./avenues";

export interface HubLight {
  current: number;
  best: number;
  todayCount: number;
  litToday: boolean;
  fullToday: boolean;
  fullDates: string[];
}

export interface StreakPair {
  current: number;
  best: number;
}

const AVENUE_IDS = AVENUES.map((avenue) => avenue.id);

export function clearedCount(cleared: Record<string, readonly string[]>, date: string): number {
  return cleared[date]?.length ?? 0;
}

/**
 * Hub Light is any one daily. Full Lantern is any two on the same day.
 * A closed unlit day breaks the light unless it is covered.
 * Today is still open: it can add to the streak, and it cannot break it.
 */
export function evaluateHubLight(opts: {
  today: string;
  from: string;
  cleared: Record<string, readonly string[]>;
  covered: ReadonlySet<string>;
  heldDay?: string | null;
}): HubLight {
  let current = 0;
  let best = 0;
  const fullDates: string[] = [];
  const note = (date: string, closed: boolean) => {
    const count = clearedCount(opts.cleared, date);
    if (count >= 2) fullDates.push(date);
    if (count >= 1) {
      current += 1;
      if (current > best) best = current;
      return;
    }
    if (!closed || opts.covered.has(date)) return;
    current = 0;
  };
  if (daysBetween(opts.from, opts.today) > 0) {
    for (const date of dateRange(opts.from, addDays(opts.today, -1))) note(date, date !== opts.heldDay);
  }
  note(opts.today, false);
  const todayCount = clearedCount(opts.cleared, opts.today);
  return { current, best, todayCount, litToday: todayCount >= 1, fullToday: todayCount >= 2, fullDates };
}

export function singleStreak(opts: {
  today: string;
  from: string;
  has: (date: string) => boolean;
  forgive: (date: string) => boolean;
  heldDay?: string | null;
}): StreakPair {
  let current = 0;
  let best = 0;
  const note = (date: string, closed: boolean) => {
    if (opts.has(date)) {
      current += 1;
      if (current > best) best = current;
      return;
    }
    if (!closed || opts.forgive(date)) return;
    current = 0;
  };
  if (daysBetween(opts.from, opts.today) > 0) {
    for (const date of dateRange(opts.from, addDays(opts.today, -1))) note(date, date !== opts.heldDay);
  }
  note(opts.today, false);
  return { current, best };
}

/** One missed Mirrorwick day per ISO week is forgiven, in calendar order. */
export function mirrorwickForgive(): (date: string) => boolean {
  const used = new Set<string>();
  return (date: string) => {
    const week = isoWeek(date);
    if (used.has(week)) return false;
    used.add(week);
    return true;
  };
}

export function neverForgive(): boolean {
  return false;
}

export function earliestCleared(cleared: Record<string, readonly string[]>): string | null {
  const dates = Object.keys(cleared).filter((date) => (cleared[date]?.length ?? 0) > 0);
  dates.sort();
  return dates[0] ?? null;
}

export function avenueHas(cleared: Record<string, readonly string[]>, id: AvenueId): (date: string) => boolean {
  return (date: string) => (cleared[date] ?? []).includes(id);
}

export interface HubSnapshot {
  light: HubLight;
  streaks: Record<AvenueId, StreakPair>;
  primary: AvenueId;
}

export function hubSnapshot(opts: {
  today: string;
  cleared: Record<string, readonly string[]>;
  covered: ReadonlySet<string>;
  heldDay?: string | null;
}): HubSnapshot {
  const from = earliestCleared(opts.cleared) ?? opts.today;
  const light = evaluateHubLight({ today: opts.today, from, cleared: opts.cleared, covered: opts.covered, heldDay: opts.heldDay });
  const streaks = {} as Record<AvenueId, StreakPair>;
  for (const id of AVENUE_IDS) {
    const played = Object.values(opts.cleared).some((list) => list.includes(id));
    const forgive = played ? mirrorwickForgive() : () => false;
    streaks[id] = singleStreak({
      today: opts.today,
      from,
      has: avenueHas(opts.cleared, id),
      forgive: (date) => date !== opts.heldDay && forgive(date),
      heldDay: opts.heldDay,
    });
  }
  return { light, streaks, primary: primaryAvenue(opts.cleared, opts.today) };
}

/** The avenue with the most dailies in the last 7 days. Ties follow the lineup. */
export function primaryAvenue(cleared: Record<string, readonly string[]>, today: string): AvenueId {
  const start = addDays(today, -6);
  const counts = new Map<AvenueId, number>();
  for (const [date, list] of Object.entries(cleared)) {
    if (date < start || date > today) continue;
    for (const id of list) {
      if (!AVENUE_IDS.includes(id as AvenueId)) continue;
      const avenue = id as AvenueId;
      counts.set(avenue, (counts.get(avenue) ?? 0) + 1);
    }
  }
  let best: AvenueId = "mirrorwick";
  let n = -1;
  for (const id of AVENUE_IDS) {
    const count = counts.get(id) ?? 0;
    if (count > n) {
      best = id;
      n = count;
    }
  }
  return best;
}

export function coverageDates(opts: {
  today: string;
  from: string;
  cleared: Record<string, readonly string[]>;
  opens: { date: string; offset: number }[];
  trioResults: { date: string; panes?: string; lanterns?: string; candles?: string }[];
  heldDay?: string | null;
}): Set<string> {
  const covered = new Set<string>(detectTzSkips(opts.opens));
  if (opts.trioResults.length) {
    const report = evaluateStreaks({
      days: opts.trioResults.map((day) => ({
        date: day.date,
        panes: day.panes as "solved" | "miss" | undefined,
        lanterns: day.lanterns as "solved" | "miss" | undefined,
        candles: day.candles as "solved" | "miss" | undefined,
      })),
      planOn: () => "free",
      tzSkips: [...covered],
    });
    for (const date of report.rests) covered.add(date);
  }
  const span = daysBetween(opts.from, opts.today) > 0 ? dateRange(opts.from, addDays(opts.today, -1)) : [];
  const played = AVENUES.map((avenue) => avenue.id).filter((id) => Object.values(opts.cleared).some((list) => list.includes(id)));
  for (const id of played) {
    const forgive = mirrorwickForgive();
    for (const date of span) {
      if (date === opts.heldDay) continue;
      if ((opts.cleared[date] ?? []).includes(id)) continue;
      if (forgive(date)) covered.add(date);
    }
  }
  return covered;
}

export function clearDaily(
  cleared: Record<string, AvenueId[]>,
  date: string,
  avenue: AvenueId,
): { cleared: Record<string, AvenueId[]>; first: boolean; count: number } {
  const list = cleared[date] ?? [];
  if (list.includes(avenue)) return { cleared, first: false, count: list.length };
  const next = [...list, avenue];
  return { cleared: { ...cleared, [date]: next }, first: true, count: next.length };
}
