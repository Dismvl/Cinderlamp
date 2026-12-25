import { sha256Words } from "../../core/sha256";
import { HUB_V1_EPOCH } from "../../core/time";
import { nextU32, uniform, xoshiro, type XoshiroState } from "../../core/xoshiro";
import layoutsFile from "./layouts.json";

export const SALT = "starpeaks-v1";
export const EPOCH = HUB_V1_EPOCH;
export const DAILY_STOCK = 18;
const RUN_LEN_BAG = [1, 2, 2, 3, 3, 3, 4, 4, 5, 6, 7];

export interface LayoutCard {
  id: number;
  x: number;
  y: number;
  layer: number;
  blockers: number[];
}

export interface Layout {
  key: string;
  name: string;
  n: number;
  width_units: number;
  height_units: number;
  pitch_px: number;
  card_w_px: number;
  card_h_px: number;
  board_w_px: number;
  board_h_px: number;
  cards: LayoutCard[];
  starlight_lines: [number, number][];
}

export type Card = [number, number];
export type Move = ["draw" | "play", number];

export interface Deal {
  tableau: Card[];
  stock: Card[];
  solution: Move[];
  attempts: number;
  solution_stock_left: number;
  solution_max_streak: number;
  candidate?: number;
  casual_win_est?: number;
  solver_best_left?: number | null;
  par_left?: number;
}

interface LayoutFile {
  daily_rotation: string[];
  journey_cycle: string[];
  layouts: Record<string, Layout>;
}

const file = layoutsFile as unknown as LayoutFile;
export const DAILY_ROTATION = file.daily_rotation;
export const JOURNEY_CYCLE = file.journey_cycle;
export const LAYOUTS: Record<string, Layout> = file.layouts;

export function layoutByKey(key: string): Layout {
  const layout = LAYOUTS[key];
  if (!layout) throw new Error(`unknown layout ${key}`);
  return layout;
}

export function dailyIndex(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const [ey, em, ed] = EPOCH.split("-").map(Number);
  const days = Math.round((Date.UTC(y!, m! - 1, d!) - Date.UTC(ey!, em! - 1, ed!)) / 86400000);
  return days + 1;
}

export function rngFor(key: string): XoshiroState {
  return xoshiro(sha256Words(key).slice(0, 4));
}

export function drawU32s(state: XoshiroState, count: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < count; i++) out.push(nextU32(state));
  return out;
}

function choice<T>(state: XoshiroState, seq: readonly T[]): T {
  return seq[uniform(state, seq.length)]!;
}

function shuffle<T>(state: XoshiroState, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = uniform(state, i + 1);
    const swap = list[i]!;
    list[i] = list[j]!;
    list[j] = swap;
  }
  return list;
}

export function adjacent(a: number, b: number): boolean {
  const delta = Math.abs(a - b);
  return delta === 1 || delta === 12;
}

function neighbours(rank: number): [number, number] {
  return [(rank % 13) + 1, (((rank - 2) % 13) + 13) % 13 + 1];
}

export function generate(layout: Layout, rng: XoshiroState, stockLen: number | null = null, minLeft = 3, maxAttempts = 400): Deal {
  const cards = layout.cards;
  const count = cards.length;
  const stockSize = stockLen ?? 52 - count;
  if (count + stockSize > 52) throw new Error("deck overflow");
  const maxFlips = stockSize - minLeft;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const counts = [0, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4];
    const removed = new Set<number>();
    const ranks = new Array<number>(count).fill(0);
    const line: Move[] = [];
    const flips: number[] = [];
    const startRun = (): [number, number] => {
      const preferred: number[] = [];
      const any: number[] = [];
      for (let rank = 1; rank <= 13; rank++) {
        if (counts[rank]! <= 0) continue;
        any.push(rank);
        if (neighbours(rank).some((next) => counts[next]! > 0)) preferred.push(rank);
      }
      const rank = choice(rng, preferred.length ? preferred : any);
      counts[rank]!--;
      flips.push(rank);
      line.push(["draw", rank]);
      return [rank, choice(rng, RUN_LEN_BAG)];
    };
    let [current, length] = startRun();
    let streak = 0;
    let ok = true;
    while (removed.size < count) {
      const available: number[] = [];
      for (const card of cards) {
        if (removed.has(card.id)) continue;
        if (card.blockers.every((blocker) => removed.has(blocker))) available.push(card.id);
      }
      const options = neighbours(current).filter((rank) => counts[rank]! > 0);
      if (streak < length && options.length > 0 && available.length > 0) {
        const id = choice(rng, available);
        const rank = choice(rng, options);
        ranks[id] = rank;
        counts[rank]!--;
        removed.add(id);
        line.push(["play", id]);
        current = rank;
        streak += 1;
        continue;
      }
      if (flips.length >= maxFlips) {
        ok = false;
        break;
      }
      [current, length] = startRun();
      streak = 0;
    }
    if (!ok) continue;
    const rest: number[] = [];
    for (let rank = 1; rank <= 13; rank++) {
      for (let copy = 0; copy < counts[rank]!; copy++) rest.push(rank);
    }
    shuffle(rng, rest);
    const stockRanks = flips.concat(rest.slice(0, stockSize - flips.length));
    const suits: number[][] = [];
    for (let rank = 1; rank <= 13; rank++) suits[rank] = shuffle(rng, [0, 1, 2, 3]);
    const tableau: Card[] = [];
    for (let i = 0; i < count; i++) tableau.push([ranks[i]!, suits[ranks[i]!]!.pop()!]);
    const stock: Card[] = stockRanks.map((rank) => [rank, suits[rank]!.pop()!]);
    const streaks: number[] = [];
    let run = 0;
    for (const [kind] of line) {
      if (kind === "draw") {
        streaks.push(run);
        run = 0;
      } else run += 1;
    }
    streaks.push(run);
    return {
      tableau,
      stock,
      solution: line,
      attempts: attempt + 1,
      solution_stock_left: stockSize - flips.length,
      solution_max_streak: Math.max(...streaks),
    };
  }
  throw new Error(`generator failed for ${layout.key}`);
}

export function replay(layout: Layout, deal: Pick<Deal, "tableau" | "stock">, moves: readonly Move[]): number {
  const tab = deal.tableau.map((card) => card[0]);
  const stock = deal.stock.map((card) => card[0]);
  const removed = new Set<number>();
  let drawn = 0;
  let top: number | null = null;
  for (const [kind, arg] of moves) {
    if (kind === "draw") {
      if (drawn >= stock.length) throw new Error("stock empty");
      top = stock[drawn]!;
      drawn += 1;
    } else {
      const card = layout.cards[arg];
      if (!card || removed.has(arg) || !card.blockers.every((blocker) => removed.has(blocker))) throw new Error("card covered");
      if (top == null || !adjacent(tab[arg]!, top)) throw new Error("not +-1");
      removed.add(arg);
      top = tab[arg]!;
    }
  }
  if (removed.size !== layout.cards.length) throw new Error("tableau not cleared");
  return stock.length - drawn;
}

export function solve(layout: Layout, deal: Pick<Deal, "tableau" | "stock">, nodeCap = 3_000_000): { best: number | null; nodes: number; complete: boolean } {
  const count = layout.cards.length;
  const tab = deal.tableau.map((card) => card[0]);
  const stock = deal.stock.map((card) => card[0]);
  const stockCount = stock.length;
  const blockMask = layout.cards.map((card) => card.blockers.reduce((mask, blocker) => mask | (1 << blocker), 0));
  const full = (1 << count) - 1;
  const seen = new Set<number>();
  let best = -1;
  let nodes = 0;
  const dfs = (mask: number, drawn: number, top: number): void => {
    nodes += 1;
    if (nodes > nodeCap) return;
    if (mask === full) {
      if (stockCount - drawn > best) best = stockCount - drawn;
      return;
    }
    if (stockCount - drawn <= best) return;
    const key = (mask * 32 + drawn) * 16 + top;
    if (seen.has(key)) return;
    seen.add(key);
    for (let i = 0; i < count; i++) {
      const bit = 1 << i;
      if ((mask & bit) === 0 && (blockMask[i]! & mask) === blockMask[i] && adjacent(tab[i]!, top)) {
        dfs(mask | bit, drawn, tab[i]!);
      }
    }
    if (drawn < stockCount) dfs(mask, drawn + 1, stock[drawn]!);
  };
  dfs(0, 1, stock[0]!);
  return { best: best >= 0 ? best : null, nodes, complete: nodes <= nodeCap };
}

export type HintMove = { kind: "play"; id: number } | { kind: "draw" };

/** First action of any winning line from the position, or null when the search finds none. */
export function winningMove(
  layout: Layout,
  tableau: readonly Card[],
  stock: readonly Card[],
  removed: readonly number[],
  drawn: number,
  top: number,
  nodeCap = 400_000,
): HintMove | null {
  const count = layout.cards.length;
  const tab = tableau.map((card) => card[0]);
  const pile = stock.map((card) => card[0]);
  const blockMask = layout.cards.map((card) => card.blockers.reduce((mask, blocker) => mask | (1 << blocker), 0));
  const full = (1 << count) - 1;
  let start = 0;
  for (const id of removed) start |= 1 << id;
  const losing = new Set<number>();
  let nodes = 0;
  let capped = false;
  const wins = (mask: number, at: number, rank: number): boolean => {
    if (capped) return false;
    nodes += 1;
    if (nodes > nodeCap) {
      capped = true;
      return false;
    }
    if (mask === full) return true;
    const key = (mask * 64 + at) * 16 + rank;
    if (losing.has(key)) return false;
    for (let i = 0; i < count; i++) {
      const bit = 1 << i;
      if ((mask & bit) === 0 && (blockMask[i]! & mask) === blockMask[i] && adjacent(tab[i]!, rank) && wins(mask | bit, at, tab[i]!)) return true;
    }
    if (at < pile.length && wins(mask, at + 1, pile[at]!)) return true;
    if (!capped) losing.add(key);
    return false;
  };
  for (let i = 0; i < count; i++) {
    const bit = 1 << i;
    if ((start & bit) === 0 && (blockMask[i]! & start) === blockMask[i] && adjacent(tab[i]!, top) && wins(start | bit, drawn, tab[i]!)) {
      return { kind: "play", id: i };
    }
  }
  if (drawn < pile.length && wins(start, drawn + 1, pile[drawn]!)) return { kind: "draw" };
  return null;
}

export function casualWinRate(layout: Layout, deal: Pick<Deal, "tableau" | "stock">, trials: number, key: string): number {
  const cards = layout.cards;
  const count = cards.length;
  const tab = deal.tableau.map((card) => card[0]);
  const stock = deal.stock.map((card) => card[0]);
  const rng = rngFor(key + SALT);
  let wins = 0;
  for (let trial = 0; trial < trials; trial++) {
    const removed = new Set<number>();
    let drawn = 1;
    let top = stock[0]!;
    for (;;) {
      const legal: number[] = [];
      for (let i = 0; i < count; i++) {
        if (removed.has(i)) continue;
        const card = cards[i]!;
        if (!card.blockers.every((blocker) => removed.has(blocker))) continue;
        if (adjacent(tab[i]!, top)) legal.push(i);
      }
      if (legal.length) {
        const id = choice(rng, legal);
        removed.add(id);
        top = tab[id]!;
        if (removed.size === count) {
          wins += 1;
          break;
        }
      } else if (drawn < stock.length) {
        top = stock[drawn]!;
        drawn += 1;
      } else break;
    }
  }
  return wins / trials;
}

export function pickBoard(
  layout: Layout,
  rng: XoshiroState,
  stockLen: number,
  minLeft: number,
  winBand: readonly [number, number],
  bestLeftMax: number,
  tag: string,
  candidates = 40,
): Deal {
  let best: { score: number; deal: Deal } | null = null;
  const centre = (winBand[0] + winBand[1]) / 2;
  for (let i = 0; i < candidates; i++) {
    const deal = generate(layout, rng, stockLen, minLeft);
    const win = casualWinRate(layout, deal, 200, `casual-${tag}-${i}`);
    const solved = solve(layout, deal, 400_000);
    deal.candidate = i;
    deal.casual_win_est = win;
    deal.solver_best_left = solved.best;
    deal.par_left = Math.max(minLeft, (solved.best ?? minLeft) - 5);
    if (solved.best != null && win >= winBand[0] && win <= winBand[1] && solved.best >= minLeft && solved.best <= bestLeftMax) return deal;
    const score = Math.abs(win - centre) + (solved.best != null && solved.best <= bestLeftMax ? 0 : 1);
    if (!best || score < best.score) best = { score, deal };
  }
  return best!.deal;
}

export function dailyBoard(date: string): { key: string; deal: Deal } {
  const key = DAILY_ROTATION[((dailyIndex(date) - 1) % DAILY_ROTATION.length + DAILY_ROTATION.length) % DAILY_ROTATION.length]!;
  const deal = pickBoard(layoutByKey(key), rngFor(date + SALT), DAILY_STOCK, 3, [0.3, 0.7], 14, date);
  deal.par_left = Math.max(3, (deal.solver_best_left ?? 3) - 1);
  return { key, deal };
}

export function journeyParams(level: number): { key: string; stock: number; minLeft: number } {
  const chapter = Math.floor((level - 1) / 10);
  const key = JOURNEY_CYCLE[(level - 1) % JOURNEY_CYCLE.length]!;
  const count = layoutByKey(key).n;
  return {
    key,
    stock: Math.min(52 - count, Math.max(16, 24 - chapter)),
    minLeft: Math.max(1, 5 - Math.floor(chapter / 2)),
  };
}

export function journeyBand(level: number): [number, number] {
  const centre = Math.max(0.4, 0.85 - 0.05 * Math.floor((level - 1) / 10));
  return [centre - 0.12, centre + 0.12];
}

export function journeyBoard(level: number): { key: string; stock: number; minLeft: number; deal: Deal } {
  const params = journeyParams(level);
  const deal = pickBoard(
    layoutByKey(params.key),
    rngFor(`journey-${level}${SALT}`),
    params.stock,
    params.minLeft,
    journeyBand(level),
    16,
    `journey-${level}`,
    30,
  );
  return { ...params, deal };
}

export function endlessBoard(runSeed: string, board: number, stockLen: number): { key: string; stockLen: number; deal: Deal } {
  const rng = rngFor(`${runSeed}|${board}starpeaks-endless-v1`);
  const keys = [DAILY_ROTATION[uniform(rng, DAILY_ROTATION.length)]!, "crescent", "cassiopeia"];
  for (const key of keys) {
    const layout = layoutByKey(key);
    const fitted = Math.min(stockLen, 52 - layout.n);
    try {
      return { key, stockLen: fitted, deal: generate(layout, rng, fitted, 0, 600) };
    } catch {
      /* The next silhouette uses the same stream. */
    }
  }
  throw new Error("endless fallback exhausted");
}
