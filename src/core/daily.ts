import type { CandlesBoard } from "../mechanics/candles";
import { candlesGenerate, candlesPar } from "../mechanics/candles";
import type { LanternsBoard } from "../mechanics/lanterns";
import { lanternsGenerate, lanternsPar } from "../mechanics/lanterns";
import type { PanesBoard } from "../mechanics/panes";
import { panesGenerate, panesPar } from "../mechanics/panes";
import type { DailyTrio } from "./persist";
import { localSeed, puzzleNumber, weekdayOf } from "./time";

export type PuzzleId = "panes" | "lanterns" | "candles";

export interface MechanicPlugin {
  id: PuzzleId | "districts";
  /** Code codename. Display names come from names.json. */
  codename: string;
  /** Null for Districts: carving tables stay off the client. */
  generate: ((tier: string, seed: number) => unknown) | null;
  par: (tier: string) => number;
}

export const MECHANICS: readonly MechanicPlugin[] = [
  { id: "panes", codename: "panes", generate: panesGenerate, par: panesPar },
  { id: "lanterns", codename: "lanterns", generate: lanternsGenerate, par: lanternsPar },
  { id: "candles", codename: "candles", generate: candlesGenerate, par: candlesPar },
  { id: "districts", codename: "districts", generate: null, par: () => 0 },
];

export interface Seeded<T> {
  board: T;
  seedUsed: number;
  reseeds: number;
}

/** trio.generate: try seed, seed+1, … up to 20. */
export function withReseed<T>(
  gen: (tier: string, seed: number) => T | null,
  tier: string,
  seed: number,
  max = 20,
): Seeded<T> | null {
  for (let i = 0; i < max; i++) {
    const board = gen(tier, seed + i);
    if (board) return { board, seedUsed: seed + i, reseeds: i };
  }
  return null;
}

/**
 * Client daily. The seed is a stand-in for HMAC-SHA256(secret, type|date|version).
 * Swap `localDailySource` for a remote JSON source before a public launch.
 * Client generation stays, because members' unlimited mode still builds boards here.
 * Districts 6×6 carving tables are not part of this payload.
 */
export function buildLocalDaily(date: string): DailyTrio {
  const tier = weekdayOf(date);
  const panes = withReseed(panesGenerate, tier, localSeed("panes", date));
  const lanterns = withReseed(lanternsGenerate, tier, localSeed("lanterns", date));
  const candles = withReseed(candlesGenerate, tier, localSeed("candles", date));
  if (!panes || !lanterns || !candles) {
    throw new Error(`No board for ${date} (${tier})`);
  }
  return {
    date,
    number: puzzleNumber(date),
    tier,
    seed: { panes: panes.seedUsed, lanterns: lanterns.seedUsed, candles: candles.seedUsed },
    panes: panes.board,
    lanterns: lanterns.board,
    candles: candles.board,
  };
}

export interface DailySource {
  load(date: string): Promise<DailyTrio>;
}

export const localDailySource: DailySource = {
  async load(date: string) {
    return buildLocalDaily(date);
  },
};

/** Later seam: signed JSON for the shared daily. Not configured. */
export const remoteDailySource: DailySource = {
  async load() {
    throw new Error("Remote daily source is not configured");
  },
};

let source: DailySource = localDailySource;

export function setDailySource(next: DailySource): void {
  source = next;
}

export function getDailySource(): DailySource {
  return source;
}

export function isPanesBoard(board: PanesBoard | LanternsBoard | CandlesBoard): board is PanesBoard {
  return "clues" in board && "k" in board && !("lanterns" in board) && !("hours" in board);
}
