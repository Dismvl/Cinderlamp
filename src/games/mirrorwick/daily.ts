import { weekdayOf } from "../../core/time";
import { dealPair, fnv1a64 } from "./rng";
import { explore, parseLevel, won, type Boards } from "./rules";

export const TUTORIALS = [
  "3|3|112,22,1|221,11,2",
  "3|4|221,121,,|122,211,,",
  "3|3|221,112,|122,112,",
  "3|4|133,211,223,|332,322,111,",
  "3|4|331,122,132,|311,221,323,",
] as const;

export interface Level {
  C: number;
  room: number[][];
  mirror: number[][];
  par: number | null;
}

export interface DailyBand {
  k: number;
  e: number;
  c: number;
  tier: "CALM" | "TENSE" | "HARD" | "BOSS";
  band: string;
}

/** Weekday Daily tier, keyed to the Hub day. Week 5 is the fifth ISO week from the launch Hub day. */
export function dailyBand(date: string, week = 1): DailyBand {
  const day = weekdayOf(date);
  if (day === "mon" || day === "tue") return { k: 3, e: 1, c: 4, tier: "TENSE", band: "E" };
  if (day === "sun") return { k: 3, e: 2, c: 4, tier: "CALM", band: "D" };
  if (day === "sat") return week >= 5 ? { k: 4, e: 1, c: 4, tier: "BOSS", band: "H" } : { k: 4, e: 1, c: 3, tier: "BOSS", band: "F" };
  return { k: 4, e: 1, c: 3, tier: "HARD", band: "F" };
}

/** Seeded weekday Daily. Same Hub day, same board. The casual-stuck window is checked offline, not on device. */
export function generateDaily(date: string, week = 1): Level {
  const band = dailyBand(date, week);
  let state = fnv1a64(`mirrorwick-daily:${date}`);
  for (let attempt = 0; attempt < 40; attempt++) {
    const dealt = dealPair(state, band.k, band.e, band.c);
    state = dealt.state;
    const boards: Boards = { room: dealt.room, mirror: dealt.mirror };
    if (won(boards, band.c) || same(boards)) continue;
    const analysis = explore(boards, band.c, 8_000);
    if (analysis.capped || analysis.opt < 4 || analysis.opt > 18) continue;
    return { C: band.c, room: boards.room, mirror: boards.mirror, par: analysis.opt };
  }
  const fallback = parseLevel(TUTORIALS[1]);
  return { C: fallback.C, room: fallback.room, mirror: fallback.mirror, par: 4 };
}

const BANDS: Record<string, { k: number; e: number; c: number; min: number; max: number }> = {
  A: { k: 2, e: 2, c: 4, min: 4, max: 6 },
  B: { k: 3, e: 2, c: 3, min: 6, max: 10 },
  C: { k: 3, e: 1, c: 3, min: 6, max: 10 },
  D: { k: 3, e: 2, c: 4, min: 9, max: 13 },
  E: { k: 3, e: 1, c: 4, min: 8, max: 14 },
  F: { k: 4, e: 1, c: 3, min: 9, max: 14 },
  G: { k: 4, e: 2, c: 3, min: 10, max: 14 },
  H: { k: 4, e: 1, c: 4, min: 11, max: 20 },
  I: { k: 4, e: 2, c: 4, min: 15, max: 17 },
};

/** Story band for a level. Seafoam starts at L56. Band H hard starts at L83. Capacity 4 arrives on calm L41. */
export function storyBand(level: number): { k: number; e: number; c: number; band: string; tier: "CALM" | "TENSE" | "HARD" | "BOSS" } {
  const tier = storyTier(level);
  let band = "C";
  if (level <= 5) band = "A";
  else if (level <= 30) band = tier === "CALM" ? (level <= 12 ? "A" : "B") : "C";
  else if (level <= 40) band = tier === "CALM" ? "B" : "C";
  else if (level <= 55) band = tier === "CALM" ? "D" : "E";
  else if (level <= 80) band = tier === "CALM" ? "D" : "F";
  else if (level <= 120) band = tier === "CALM" ? "G" : tier === "TENSE" ? "F" : "H";
  else if (tier === "CALM") band = Math.floor((level - 121) / 10) % 2 === 0 ? "G" : "I";
  else band = tier === "TENSE" ? "F" : "H";
  const spec = BANDS[band]!;
  return { k: spec.k, e: spec.e, c: spec.c, band, tier };
}

/** Seeded Story level. Levels 1-5 stay the tutorial boards. */
export function generateStory(level: number): Level {
  if (level <= 5) return tutorial(level - 1);
  const band = storyBand(level);
  const spec = BANDS[band.band]!;
  let state = fnv1a64(`mirrorwick-v1:${level}`);
  for (let attempt = 0; attempt < 48; attempt++) {
    const dealt = dealPair(state, band.k, band.e, band.c);
    state = dealt.state;
    const boards: Boards = { room: dealt.room, mirror: dealt.mirror };
    if (won(boards, band.c) || same(boards)) continue;
    const analysis = explore(boards, band.c, 12_000);
    if (analysis.capped || analysis.opt < spec.min || analysis.opt > spec.max) continue;
    return { C: band.c, room: boards.room, mirror: boards.mirror, par: analysis.opt };
  }
  const fallback = parseLevel(TUTORIALS[1]);
  return { C: band.c, room: fallback.room, mirror: fallback.mirror, par: spec.min };
}

const RAMP = ["C", "T", "H", "T", "C", "H", "T", "H", "T", "B"] as const;

/** Story tier for levels 1-200. L1-5 stay the tutorial boards. */
export function storyTier(level: number): "CALM" | "TENSE" | "HARD" | "BOSS" {
  if (level <= 5) return "CALM";
  if (level <= 30) {
    if (level === 25) return "TENSE";
    if (level === 7 || level === 10 || level === 15) return "CALM";
    const slot = (level - 6) % 5;
    return slot === 4 ? "HARD" : slot % 2 === 0 ? "CALM" : "TENSE";
  }
  const letter = RAMP[(level - 31) % 10]!;
  if (letter === "C") return "CALM";
  if (letter === "T") return "TENSE";
  if (letter === "H") return "HARD";
  return "BOSS";
}

export function tutorial(index: number): Level {
  const parsed = parseLevel(TUTORIALS[index] ?? TUTORIALS[0]);
  return { C: parsed.C, room: parsed.room, mirror: parsed.mirror, par: null };
}

function same(boards: Boards): boolean {
  return JSON.stringify(boards.room) === JSON.stringify(boards.mirror);
}
