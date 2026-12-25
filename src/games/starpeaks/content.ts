import dailyFile from "./content/daily.json";
import journeyFile from "./content/journey.json";
import type { Card, Move } from "./generate";

export interface PackedBoard {
  id: string;
  date?: string;
  daily_n?: number;
  level?: number;
  layout: string;
  stock_len: number;
  min_left?: number;
  tableau: Card[];
  stock: Card[];
  par_left: number;
  par_left_legacy?: number;
  streak_par?: number;
  solver_best_left: number | null;
  solution: Move[];
  solution_stock_left: number;
  gen_version: string;
}

interface DailyFile {
  epoch: string;
  boards: PackedBoard[];
}

interface JourneyFile {
  levels: PackedBoard[];
}

const daily = dailyFile as unknown as DailyFile;
const journey = journeyFile as unknown as JourneyFile;
const byDate = new Map(daily.boards.map((board) => [board.date, board]));
const byLevel = new Map(journey.levels.map((board) => [board.level, board]));

export const PACK_EPOCH = daily.epoch;

export function packedDaily(date: string): PackedBoard | null {
  return byDate.get(date) ?? null;
}

export function packedJourney(level: number): PackedBoard | null {
  return byLevel.get(level) ?? null;
}

export function packedDailyCount(): number {
  return daily.boards.length;
}

export function packedJourneyCount(): number {
  return journey.levels.length;
}
