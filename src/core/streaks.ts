import { addDays, daysBetween, isoWeek, monthId, weekdayOf } from "./time";

export type Plan = "free" | "member";
export type PuzzleStatus = "solved" | "revealed" | "abandoned" | "in_progress" | "miss";
export type StreakKind = "panes" | "lanterns" | "candles" | "trio";

export interface DayInput {
  date: string;
  panes?: PuzzleStatus;
  lanterns?: PuzzleStatus;
  candles?: PuzzleStatus;
  districts?: PuzzleStatus;
}

export interface StreakReport {
  current: Record<StreakKind | "districtsWeekend", number>;
  best: Record<StreakKind | "districtsWeekend", number>;
  /** Headline calendar: solved trio, rest, miss, or tz_skip. */
  calendar: Record<string, "solved" | "rest" | "miss" | "tz_skip">;
  rests: string[];
  breaks: { date: string; kinds: StreakKind[] }[];
  tzSkips: string[];
}

const KINDS: StreakKind[] = ["panes", "lanterns", "candles", "trio"];

function solved(status: PuzzleStatus | undefined): boolean {
  return status === "solved";
}

function bump(current: StreakReport["current"], best: StreakReport["best"], kind: StreakKind | "districtsWeekend"): void {
  current[kind] += 1;
  if (current[kind] > best[kind]) best[kind] = current[kind];
}

/**
 * Rest days and streaks. A rest covers every trio streak that would break that date
 * and does not increment them. Solved puzzles on that date still increment.
 * The weekend Districts streak is never covered.
 * An exact one-day timezone skip is covered without spending a rest.
 */
export function evaluateStreaks(opts: {
  days: DayInput[];
  planOn: (date: string) => Plan;
  tzSkips?: string[];
}): StreakReport {
  const tz = new Set(opts.tzSkips ?? []);
  const current = { panes: 0, lanterns: 0, candles: 0, trio: 0, districtsWeekend: 0 };
  const best = { panes: 0, lanterns: 0, candles: 0, trio: 0, districtsWeekend: 0 };
  const calendar: StreakReport["calendar"] = {};
  const rests: string[] = [];
  const breaks: StreakReport["breaks"] = [];
  const byDate = new Map(opts.days.map((d) => [d.date, d]));

  const dates = [...new Set(opts.days.map((d) => d.date))].sort();
  for (const date of dates) {
    if (tz.has(date)) {
      calendar[date] = "tz_skip";
      continue;
    }
    const day = byDate.get(date)!;
    const panes = solved(day.panes);
    const lanterns = solved(day.lanterns);
    const candles = solved(day.candles);
    const trio = panes && lanterns && candles;
    const got: Record<StreakKind, boolean> = { panes, lanterns, candles, trio };
    const broken = KINDS.filter((k) => !got[k]);
    if (!broken.length) {
      for (const k of KINDS) bump(current, best, k);
      calendar[date] = "solved";
    } else {
      const plan = opts.planOn(date);
      const periodOf = (d: string) => (plan === "member" ? isoWeek(d) : monthId(d));
      const period = periodOf(date);
      const used = rests.some((d) => periodOf(d) === period);
      if (!used) {
        rests.push(date);
        calendar[date] = "rest";
        for (const k of KINDS) if (got[k]) bump(current, best, k);
      } else {
        calendar[date] = "miss";
        breaks.push({ date, kinds: broken });
        for (const k of KINDS) {
          if (!got[k]) current[k] = 0;
          else bump(current, best, k);
        }
      }
    }

    if (weekdayOf(date) === "sun") {
      const sat = addDays(date, -1);
      const satDay = byDate.get(sat);
      const weekend = solved(day.districts) || solved(satDay?.districts);
      if (weekend) bump(current, best, "districtsWeekend");
      else current.districtsWeekend = 0;
    }
  }

  return { current, best, calendar, rests, breaks, tzSkips: [...tz] };
}

/** Dates from `from` through `through`, inclusive. */
export function dateRange(from: string, through: string): string[] {
  if (daysBetween(from, through) < 0) return [];
  const out: string[] = [];
  for (let d = from; daysBetween(d, through) >= 0; d = addDays(d, 1)) out.push(d);
  return out;
}

export function detectTzSkips(opens: { date: string; offset: number }[]): string[] {
  const skips: string[] = [];
  const seen: { date: string; offset: number }[] = [];
  for (const open of opens) {
    const prev = seen[seen.length - 1];
    if (prev && prev.date === open.date) continue;
    if (prev) {
      const gap = daysBetween(prev.date, open.date);
      if (gap === 2 && prev.offset !== open.offset) skips.push(addDays(prev.date, 1));
    }
    seen.push(open);
  }
  return skips;
}

export function restCaption(rests: string[], date: string, plan: Plan): string {
  const period = plan === "member" ? isoWeek(date) : monthId(date);
  const used = rests.some((d) => (plan === "member" ? isoWeek(d) : monthId(d)) === period);
  if (plan === "member") return used ? "Rest day: used this week" : "Rest day: available this week";
  return used ? "Rest day: used this month" : "Rest day: available this month";
}
