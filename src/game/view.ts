import { districtsOffer } from "../core/districts";
import type { DayResults, PuzzleResult, SaveBody } from "../core/persist";
import { detectTzSkips, evaluateStreaks, restCaption, type PuzzleStatus, type StreakReport } from "../core/streaks";
import { addDays, puzzleDateFrom, weekDates } from "../core/time";

const TRIO = ["panes", "lanterns", "candles"] as const;

export interface StreakView {
  today: string;
  report: StreakReport;
  current: StreakReport["current"];
  best: StreakReport["best"];
  rest: string;
  solvedBoards: number;
  clean: number;
  swift: number;
  week: { date: string; mark: "solved" | "rest" | "today" | "empty" }[];
  offerDistricts: ReturnType<typeof districtsOffer>;
}

function statusOf(result: PuzzleResult | undefined): PuzzleStatus {
  if (!result || result.status === "in_progress") return "miss";
  if (result.status === "solved") return "solved";
  if (result.status === "revealed") return "revealed";
  return "abandoned";
}

export function career(results: Record<string, DayResults>): { solved: number; clean: number; swift: number } {
  let solved = 0;
  let clean = 0;
  let swift = 0;
  for (const day of Object.values(results)) {
    for (const kind of TRIO) {
      const result = day[kind];
      if (result?.status === "solved") {
        solved += 1;
        if (result.seals.clean) clean += 1;
        if (result.seals.swift) swift += 1;
      }
    }
  }
  return { solved, clean, swift };
}

export function closureNote(calendar: StreakReport["calendar"], yesterday: string, already: string | null): string | null {
  if (already === yesterday) return null;
  if (calendar[yesterday] === "rest") return "Rest day used, streak kept";
  if (calendar[yesterday] === "miss") return "A fresh start";
  return null;
}

/** Closed days only. Today is added on top so an unfinished trio does not spend a rest. */
export function streakView(save: Pick<SaveBody, "results" | "opens">, now: Date, plan: "free" | "member" = "free"): StreakView {
  const today = puzzleDateFrom(now);
  const tz = detectTzSkips(save.opens);
  const known = new Set<string>();
  for (const date of Object.keys(save.results)) if (date < today) known.add(date);
  for (const open of save.opens) if (open.date < today) known.add(open.date);
  for (const date of tz) if (date < today) known.add(date);
  const sorted = [...known].sort();
  const days = sorted.length
    ? enumerate(sorted[0]!, sorted[sorted.length - 1]!).map((date) => ({
        date,
        panes: statusOf(save.results[date]?.panes),
        lanterns: statusOf(save.results[date]?.lanterns),
        candles: statusOf(save.results[date]?.candles),
        districts: save.results[date]?.districts ? statusOf(save.results[date]?.districts) : undefined,
      }))
    : [];
  const report = evaluateStreaks({ days, planOn: () => plan, tzSkips: tz });
  const todayResults = save.results[today];
  const current = { ...report.current };
  const best = { ...report.best };
  for (const kind of TRIO) {
    if (todayResults?.[kind]?.status === "solved") {
      current[kind] += 1;
      if (current[kind] > best[kind]) best[kind] = current[kind];
    }
  }
  const trioToday = TRIO.every((kind) => todayResults?.[kind]?.status === "solved");
  if (trioToday) {
    current.trio += 1;
    if (current.trio > best.trio) best.trio = current.trio;
  }
  const totals = career(save.results);
  const week = weekDates(today).map((date) => {
    let mark: "solved" | "rest" | "today" | "empty" = "empty";
    if (date === today) mark = trioToday ? "solved" : "today";
    else if (date < today && report.calendar[date] === "solved") mark = "solved";
    else if (date < today && report.calendar[date] === "rest") mark = "rest";
    return { date, mark };
  });
  return {
    today,
    report,
    current,
    best,
    rest: restCaption(report.rests, today, plan),
    solvedBoards: totals.solved,
    clean: totals.clean,
    swift: totals.swift,
    week,
    offerDistricts: districtsOffer(today, plan),
  };
}

function enumerate(from: string, through: string): string[] {
  const out: string[] = [];
  for (let date = from; date <= through; date = addDays(date, 1)) out.push(date);
  return out;
}

export function yesterdayOf(today: string): string {
  return addDays(today, -1);
}
