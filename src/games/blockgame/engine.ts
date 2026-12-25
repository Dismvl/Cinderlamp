import { sha256Words } from "../../core/sha256";
import { copyState, nextU32, uniform, xoshiro, type XoshiroState } from "../../core/xoshiro";

/** Code id only. The display name lives in names.json. */
export const GAME_ID = "blockgame";
export const SALT = `${GAME_ID}-v1`;
export const N = 8;
export const FULL = 0xff;
export const DAILY_TARGET = 200;
export const SWAP_COST = 40;
export const CONTINUE_COST = 75;
export const DEWDROPS = 4;

export const PLACE_PER_CELL = 1;
export const LINE_POINTS = 10;
export const MULTI_BONUS: Record<number, number> = { 0: 0, 1: 0, 2: 20, 3: 60, 4: 120, 5: 200 };
export const MULTI_BONUS_6PLUS = 300;
export const BLOOM_POINTS = 25;
export const BOARD_CLEAR_BONUS = 300;

export type Cell = "." | "#" | "o" | "*";

export interface Piece {
  index: number;
  id: string;
  family: string;
  cells: [number, number][];
  w: number;
  h: number;
  size: number;
  weight: number;
  tier: "small" | "mid" | "big";
  rowmasks: number[];
}

type CellPair = [number, number];

function norm(cells: CellPair[]): CellPair[] {
  const r0 = Math.min(...cells.map(([r]) => r));
  const c0 = Math.min(...cells.map(([, c]) => c));
  return cells
    .map(([r, c]) => [r - r0, c - c0] as CellPair)
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

function rot(cells: CellPair[]): CellPair[] {
  return norm(cells.map(([r, c]) => [-c, r] as CellPair));
}

function orients(cells: CellPair[]): CellPair[][] {
  const out: CellPair[][] = [];
  let cur = norm(cells);
  for (let i = 0; i < 4; i++) {
    const key = JSON.stringify(cur);
    if (!out.some((item) => JSON.stringify(item) === key)) out.push(cur);
    cur = rot(cur);
  }
  return out;
}

const DEF: { family: string; base: CellPair[]; weight: number; tier: Piece["tier"] }[] = [
  { family: "O1", base: [[0, 0]], weight: 4, tier: "small" },
  { family: "I2", base: [[0, 0], [0, 1]], weight: 6, tier: "small" },
  { family: "I3", base: [[0, 0], [0, 1], [0, 2]], weight: 7, tier: "small" },
  { family: "V3", base: [[0, 0], [1, 0], [1, 1]], weight: 6, tier: "small" },
  { family: "I4", base: [[0, 0], [0, 1], [0, 2], [0, 3]], weight: 6, tier: "mid" },
  { family: "O4", base: [[0, 0], [0, 1], [1, 0], [1, 1]], weight: 8, tier: "mid" },
  { family: "T4", base: [[0, 0], [0, 1], [0, 2], [1, 1]], weight: 4, tier: "mid" },
  { family: "S4", base: [[0, 1], [0, 2], [1, 0], [1, 1]], weight: 3, tier: "mid" },
  { family: "Z4", base: [[0, 0], [0, 1], [1, 1], [1, 2]], weight: 3, tier: "mid" },
  { family: "J4", base: [[0, 1], [1, 1], [2, 0], [2, 1]], weight: 4, tier: "mid" },
  { family: "L4", base: [[0, 0], [1, 0], [2, 0], [2, 1]], weight: 4, tier: "mid" },
  { family: "I5", base: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], weight: 5, tier: "mid" },
  { family: "P5", base: [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0]], weight: 4, tier: "mid" },
  { family: "U5", base: [[0, 0], [0, 2], [1, 0], [1, 1], [1, 2]], weight: 3, tier: "mid" },
  { family: "V5", base: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]], weight: 3, tier: "mid" },
  { family: "W5", base: [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2]], weight: 2, tier: "mid" },
  { family: "T5", base: [[0, 0], [0, 1], [0, 2], [1, 1], [2, 1]], weight: 2, tier: "mid" },
  { family: "R6", base: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]], weight: 4, tier: "big" },
  { family: "O9", base: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]], weight: 3, tier: "big" },
];

export const PIECES: Piece[] = [];
for (const def of DEF) {
  const turns = orients(def.base);
  turns.forEach((cells, k) => {
    const h = Math.max(...cells.map(([r]) => r)) + 1;
    const w = Math.max(...cells.map(([, c]) => c)) + 1;
    const rowmasks = Array.from({ length: h }, () => 0);
    for (const [r, c] of cells) rowmasks[r] = (rowmasks[r] ?? 0) | (1 << c);
    const id = turns.length === 1 ? def.family : `${def.family}_${k}`;
    PIECES.push({
      index: PIECES.length,
      id,
      family: def.family,
      cells,
      w,
      h,
      size: cells.length,
      weight: def.weight,
      tier: def.tier,
      rowmasks,
    });
  });
}

export const PIDX = new Map(PIECES.map((piece) => [piece.id, piece.index]));
export const TOTAL_W = PIECES.reduce((sum, piece) => sum + piece.weight, 0);

export function seedWords(key: string): number[] {
  return sha256Words(key);
}

export interface BlockStreams {
  deal: XoshiroState;
  swap: XoshiroState;
  dewdrop: XoshiroState;
}

function streams(keyBase: string): BlockStreams {
  return {
    deal: xoshiro(seedWords(`${keyBase}|deal`).slice(0, 4)),
    swap: xoshiro(seedWords(`${keyBase}|swap`).slice(0, 4)),
    dewdrop: xoshiro(seedWords(`${keyBase}|dewdrop`).slice(0, 4)),
  };
}

export function dailyStreams(dateIso: string): BlockStreams {
  return streams(dateIso + SALT);
}

export function endlessStreams(runSeedHex: string): BlockStreams {
  return streams(`${runSeedHex}${GAME_ID}-endless-v1`);
}

export function drawU32s(state: XoshiroState, count: number): number[] {
  const copy = copyState(state);
  return Array.from({ length: count }, () => nextU32(copy));
}

export function weightedPick(rng: XoshiroState): number {
  let x = uniform(rng, TOTAL_W);
  for (let i = 0; i < PIECES.length; i++) {
    const weight = PIECES[i]!.weight;
    if (x < weight) return i;
    x -= weight;
  }
  return PIECES.length - 1;
}

export function fits(board: readonly number[], pi: number, r: number, c: number): boolean {
  const piece = PIECES[pi]!;
  if (r < 0 || c < 0 || r + piece.h > N || c + piece.w > N) return false;
  for (let k = 0; k < piece.h; k++) {
    if ((board[r + k]! & (piece.rowmasks[k]! << c)) !== 0) return false;
  }
  return true;
}

export function anyFit(board: readonly number[], pi: number): boolean {
  const piece = PIECES[pi]!;
  for (let r = 0; r <= N - piece.h; r++) {
    for (let c = 0; c <= N - piece.w; c++) {
      if (fits(board, pi, r, c)) return true;
    }
  }
  return false;
}

export const TIER_SCORES = [200, 660, 1200] as const;
export const TIER_NAMES = [null, "Kindled", "Glowing", "Blazing"] as const;
export const CHASE_COINS: Record<number, number> = { 2: 3, 3: 5 };
export const HUB_DAILY_COIN_CAP = 30;

export function dailyTier(score: number): 0 | 1 | 2 | 3 {
  let tier: 0 | 1 | 2 | 3 = 0;
  for (let i = 0; i < TIER_SCORES.length; i++) if (score >= TIER_SCORES[i]!) tier = (i + 1) as 1 | 2 | 3;
  return tier;
}

export function dailyCoinsEarned(bestTier: number): number {
  if (bestTier < 1) return 0;
  return 10 + (bestTier >= 2 ? 3 : 0) + (bestTier >= 3 ? 5 : 0);
}

export function dailyCoinAward(prevBest: number, newBest: number, credited: boolean, already: number): number {
  if (!credited) return 0;
  const delta = Math.max(0, dailyCoinsEarned(newBest) - dailyCoinsEarned(prevBest));
  return Math.min(delta, Math.max(0, HUB_DAILY_COIN_CAP - already));
}

export function multiBonus(lines: number): number {
  if (lines >= 6) return MULTI_BONUS_6PLUS;
  return MULTI_BONUS[lines] ?? 0;
}

export function comboMult(combo: number): number {
  return Math.min(4, 1 + 0.5 * Math.max(0, combo - 1));
}

/** Combo 0–1 shows ×1.0. From combo 2 the label uses the multiplier, capped at ×4.0. */
export function comboLabel(combo: number): string {
  const mult = comboMult(combo).toFixed(1);
  return combo >= 2 ? `Smoldering combo ×${mult}` : `Combo ×${mult}`;
}

export function boardRows(board: readonly number[], dew: Iterable<number>): string[] {
  const marks = dew instanceof Set ? dew : new Set(dew);
  const rows: string[] = [];
  for (let r = 0; r < N; r++) {
    let line = "";
    for (let c = 0; c < N; c++) {
      const filled = ((board[r]! >> c) & 1) === 1;
      const drop = marks.has(r * N + c);
      line += filled ? (drop ? "*" : "#") : drop ? "o" : ".";
    }
    rows.push(line);
  }
  return rows;
}

export function dewdropCells(rng: XoshiroState): number[] {
  const quads: [number, number][] = [[0, 0], [0, 4], [4, 0], [4, 4]];
  return quads.map(([qr, qc]) => {
    const k = uniform(rng, 16);
    return (qr + Math.floor(k / 4)) * N + (qc + (k % 4));
  });
}

export interface PlaceResult {
  piece: string;
  gain: number;
  lines: number;
  rows: number[];
  cols: number[];
  combo: number;
  bloom: number;
  boardClear: boolean;
  score: number;
  refilled: boolean;
}

export interface GameState {
  mode: "daily" | "endless";
  board: number[];
  dew: number[];
  tray: (number | null)[];
  trayNo: number;
  score: number;
  placements: number;
  combo: number;
  maxCombo: number;
  linesTotal: number;
  maxLinesMove: number;
  blooms: number;
  boardClears: number;
  swapsUsed: number;
  continuesUsed: number;
  deal: XoshiroState;
  swap: XoshiroState;
  dewdrop: XoshiroState;
}

export class Game {
  mode: "daily" | "endless";
  board: number[];
  dew: Set<number>;
  tray: (number | null)[];
  trayNo: number;
  score: number;
  placements: number;
  combo: number;
  maxCombo: number;
  linesTotal: number;
  maxLinesMove: number;
  blooms: number;
  boardClears: number;
  swapsUsed: number;
  continuesUsed: number;
  deal: XoshiroState;
  swapRng: XoshiroState;
  dewdrop: XoshiroState;

  constructor(streams: BlockStreams, mode: "daily" | "endless" = "daily") {
    this.mode = mode;
    this.board = Array.from({ length: N }, () => 0);
    this.dew = new Set(dewdropCells(streams.dewdrop));
    this.tray = [null, null, null];
    this.trayNo = 0;
    this.score = 0;
    this.placements = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.linesTotal = 0;
    this.maxLinesMove = 0;
    this.blooms = 0;
    this.boardClears = 0;
    this.swapsUsed = 0;
    this.continuesUsed = 0;
    this.deal = copyState(streams.deal);
    this.swapRng = copyState(streams.swap);
    this.dewdrop = copyState(streams.dewdrop);
    this.refill();
  }

  static fromState(state: GameState): Game {
    const game = Object.create(Game.prototype) as Game;
    game.mode = state.mode;
    game.board = state.board.slice();
    game.dew = new Set(state.dew);
    game.tray = state.tray.slice();
    game.trayNo = state.trayNo;
    game.score = state.score;
    game.placements = state.placements;
    game.combo = state.combo;
    game.maxCombo = state.maxCombo;
    game.linesTotal = state.linesTotal;
    game.maxLinesMove = state.maxLinesMove;
    game.blooms = state.blooms;
    game.boardClears = state.boardClears;
    game.swapsUsed = state.swapsUsed;
    game.continuesUsed = state.continuesUsed;
    game.deal = copyState(state.deal);
    game.swapRng = copyState(state.swap);
    game.dewdrop = copyState(state.dewdrop);
    return game;
  }

  snapshot(): GameState {
    return {
      mode: this.mode,
      board: this.board.slice(),
      dew: [...this.dew].sort((a, b) => a - b),
      tray: this.tray.slice(),
      trayNo: this.trayNo,
      score: this.score,
      placements: this.placements,
      combo: this.combo,
      maxCombo: this.maxCombo,
      linesTotal: this.linesTotal,
      maxLinesMove: this.maxLinesMove,
      blooms: this.blooms,
      boardClears: this.boardClears,
      swapsUsed: this.swapsUsed,
      continuesUsed: this.continuesUsed,
      deal: copyState(this.deal),
      swap: copyState(this.swapRng),
      dewdrop: copyState(this.dewdrop),
    };
  }

  refill(): void {
    this.tray = [weightedPick(this.deal), weightedPick(this.deal), weightedPick(this.deal)];
    this.trayNo += 1;
  }

  swap(slot: number): number | null {
    if (this.tray[slot] == null) return null;
    const piece = weightedPick(this.swapRng);
    this.tray[slot] = piece;
    this.swapsUsed += 1;
    return piece;
  }

  remaining(): number[] {
    return this.tray.flatMap((piece, slot) => (piece == null ? [] : [slot]));
  }

  over(): boolean {
    return !this.remaining().some((slot) => anyFit(this.board, this.tray[slot]!));
  }

  continueRows(): number[] {
    const pop = (mask: number) => mask.toString(2).replace(/0/g, "").length;
    return Array.from({ length: N }, (_, r) => r)
      .sort((a, b) => pop(this.board[b]!) - pop(this.board[a]!) || a - b)
      .slice(0, 3)
      .sort((a, b) => a - b);
  }

  doContinue(): boolean {
    if (this.continuesUsed >= 1) return false;
    for (const r of this.continueRows()) {
      this.board[r] = 0;
      for (let c = 0; c < N; c++) this.dew.delete(r * N + c);
    }
    this.continuesUsed += 1;
    this.combo = 0;
    while (this.dew.size < DEWDROPS) {
      const before = this.dew.size;
      this.respawnDewdrop();
      if (this.dew.size === before) break;
    }
    return true;
  }

  place(slot: number, r: number, c: number): PlaceResult | null {
    const pi = this.tray[slot];
    if (pi == null || !fits(this.board, pi, r, c)) return null;
    const piece = PIECES[pi]!;
    for (const [dr, dc] of piece.cells) this.board[r + dr] = this.board[r + dr]! | (1 << (c + dc));
    let gained = PLACE_PER_CELL * piece.size;
    const rows: number[] = [];
    const cols: number[] = [];
    for (let row = 0; row < N; row++) if (this.board[row] === FULL) rows.push(row);
    for (let col = 0; col < N; col++) {
      if (this.board.every((mask) => ((mask >> col) & 1) === 1)) cols.push(col);
    }
    const lines = rows.length + cols.length;
    let bloom = 0;
    let boardClear = false;
    if (lines) {
      const cleared: number[] = [];
      const seen = new Set<number>();
      for (const rr of rows) {
        for (let cc = 0; cc < N; cc++) {
          const idx = rr * N + cc;
          if (!seen.has(idx)) {
            seen.add(idx);
            cleared.push(idx);
          }
        }
      }
      for (const cc of cols) {
        for (let rr = 0; rr < N; rr++) {
          const idx = rr * N + cc;
          if (!seen.has(idx)) {
            seen.add(idx);
            cleared.push(idx);
          }
        }
      }
      const bloomed = cleared.filter((idx) => this.dew.has(idx));
      bloom = bloomed.length;
      this.combo += 1;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      const clearPts = LINE_POINTS * lines + multiBonus(lines);
      gained += Math.floor(clearPts * comboMult(this.combo) + 0.5);
      gained += BLOOM_POINTS * bloom;
      for (const rr of rows) this.board[rr] = 0;
      for (const cc of cols) {
        for (let rr = 0; rr < N; rr++) this.board[rr] = this.board[rr]! & ~(1 << cc);
      }
      for (const idx of cleared) this.dew.delete(idx);
      for (let i = 0; i < bloomed.length; i++) this.respawnDewdrop();
      this.linesTotal += lines;
      this.maxLinesMove = Math.max(this.maxLinesMove, lines);
      this.blooms += bloom;
      if (this.board.every((mask) => mask === 0)) {
        boardClear = true;
        this.boardClears += 1;
        gained += BOARD_CLEAR_BONUS;
      }
    } else {
      this.combo = 0;
    }
    this.score += gained;
    this.placements += 1;
    this.tray[slot] = null;
    let refilled = false;
    if (this.remaining().length === 0) {
      this.refill();
      refilled = true;
    }
    return {
      piece: piece.id,
      gain: gained,
      lines,
      rows,
      cols,
      combo: this.combo,
      bloom,
      boardClear,
      score: this.score,
      refilled,
    };
  }

  respawnDewdrop(): void {
    const empty: number[] = [];
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const idx = r * N + c;
        if (((this.board[r]! >> c) & 1) === 0 && !this.dew.has(idx)) empty.push(idx);
      }
    }
    if (empty.length) this.dew.add(empty[uniform(this.dewdrop, empty.length)]!);
  }

  trayIds(): (string | null)[] {
    return this.tray.map((piece) => (piece == null ? null : PIECES[piece]!.id));
  }
}

export function newDaily(hubDayIso: string): Game {
  return new Game(dailyStreams(hubDayIso), "daily");
}

export function newEndless(runSeedHex: string): Game {
  return new Game(endlessStreams(runSeedHex), "endless");
}

export function randomSeedHex(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function emptyBoard(): { rows: string[] } {
  return { rows: Array.from({ length: N }, () => ".".repeat(N)) };
}
