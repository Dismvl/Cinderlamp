import { sha256Words } from "../../core/sha256";
import { copyState, nextU32, uniform, xoshiro, type XoshiroState } from "../../core/xoshiro";

export type Dir = "left" | "right" | "up" | "down";

export const EMBER_SALT = "ember2048-v1";
const PAR_SLACK: Record<number, number> = { 256: 20, 512: 36 };

const LINES: Record<Dir, number[][]> = {
  left: [0, 1, 2, 3].map((row) => [0, 1, 2, 3].map((col) => row * 4 + col)),
  right: [0, 1, 2, 3].map((row) => [3, 2, 1, 0].map((col) => row * 4 + col)),
  up: [0, 1, 2, 3].map((col) => [0, 1, 2, 3].map((row) => row * 4 + col)),
  down: [0, 1, 2, 3].map((col) => [3, 2, 1, 0].map((row) => row * 4 + col)),
};

export interface RngSnapshot {
  board: number[];
  score: number;
  moves: number;
  spawns: number;
  cell: XoshiroState;
  value: XoshiroState;
}

export interface EmberGame {
  board: number[];
  score: number;
  moves: number;
  spawns: number;
  cell: XoshiroState;
  value: XoshiroState;
  undo: RngSnapshot | null;
  undosUsed: number;
}

export interface SlideResult {
  board: number[];
  gain: number;
  changed: boolean;
}

/** Monday = 0 … Sunday = 6, from a YYYY-MM-DD board date. */
export function weekdayIndex(dateIso: string): number {
  const [year, month, day] = dateIso.split("-").map(Number);
  const utc = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1)).getUTCDay();
  return (utc + 6) % 7;
}

/** 256 Monday–Thursday, 512 Friday–Sunday. */
export function targetValue(dateIso: string): 256 | 512 {
  return weekdayIndex(dateIso) <= 3 ? 256 : 512;
}

export function seedWords(key: string): number[] {
  return sha256Words(key);
}

export function dailyStreams(dateIso: string): { cell: XoshiroState; value: XoshiroState } {
  const words = seedWords(`${dateIso}${EMBER_SALT}`);
  return { cell: xoshiro(words.slice(0, 4)), value: xoshiro(words.slice(4, 8)) };
}

export function valuesOf(board: readonly number[]): number[] {
  return board.map((exp) => (exp ? 1 << exp : 0));
}

export function maxTile(board: readonly number[]): number {
  const exp = Math.max(...board);
  return exp ? 1 << exp : 0;
}

/** Slide one line of exponents toward index 0. Each tile merges at most once. */
export function slideExponents(row: readonly number[]): { out: number[]; gain: number; changed: boolean } {
  const tiles = row.filter((exp) => exp > 0);
  const out: number[] = [];
  let gain = 0;
  for (let i = 0; i < tiles.length; i++) {
    const exp = tiles[i]!;
    if (i + 1 < tiles.length && tiles[i + 1] === exp && exp < 15) {
      out.push(exp + 1);
      gain += 1 << (exp + 1);
      i += 1;
    } else {
      out.push(exp);
    }
  }
  while (out.length < 4) out.push(0);
  const changed = out.some((exp, index) => exp !== row[index]);
  return { out, gain, changed };
}

/** Tile values, for the spec's merge table. */
export function slideLine(line: readonly number[]): { line: number[]; score: number; merges: number } {
  const exponents = line.map((value) => (value ? value.toString(2).length - 1 : 0));
  const slid = slideExponents(exponents);
  let merges = 0;
  const tiles = line.filter((value) => value > 0);
  for (let i = 0; i < tiles.length; i++) {
    if (i + 1 < tiles.length && tiles[i] === tiles[i + 1]) {
      merges += 1;
      i += 1;
    }
  }
  return { line: valuesOf(slid.out), score: slid.gain, merges };
}

export function slide(board: readonly number[], direction: Dir): SlideResult {
  const next = board.slice();
  let gain = 0;
  let changed = false;
  for (const line of LINES[direction]) {
    const row = line.map((index) => board[index] ?? 0);
    const slid = slideExponents(row);
    if (!slid.changed) continue;
    changed = true;
    gain += slid.gain;
    line.forEach((index, place) => {
      next[index] = slid.out[place] ?? 0;
    });
  }
  return { board: next, gain, changed };
}

export function empties(board: readonly number[]): number[] {
  const cells: number[] = [];
  for (let i = 0; i < 16; i++) if (board[i] === 0) cells.push(i);
  return cells;
}

export function canMove(board: readonly number[]): boolean {
  if (board.includes(0)) return true;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const value = board[row * 4 + col];
      if (col < 3 && board[row * 4 + col + 1] === value) return true;
      if (row < 3 && board[(row + 1) * 4 + col] === value) return true;
    }
  }
  return false;
}

function spawn(game: EmberGame): { index: number; exp: number } | null {
  const open = empties(game.board);
  if (!open.length) return null;
  const index = open[uniform(game.cell, open.length)]!;
  const exp = uniform(game.value, 10) === 0 ? 2 : 1;
  game.board[index] = exp;
  game.spawns += 1;
  return { index, exp };
}

export function snapshot(game: EmberGame): RngSnapshot {
  return {
    board: game.board.slice(),
    score: game.score,
    moves: game.moves,
    spawns: game.spawns,
    cell: copyState(game.cell),
    value: copyState(game.value),
  };
}

export function newGame(cell: XoshiroState, value: XoshiroState, startTiles = 2): EmberGame {
  const game: EmberGame = {
    board: Array.from({ length: 16 }, () => 0),
    score: 0,
    moves: 0,
    spawns: 0,
    cell,
    value,
    undo: null,
    undosUsed: 0,
  };
  for (let i = 0; i < startTiles; i++) spawn(game);
  return game;
}

export function newDaily(dateIso: string): EmberGame {
  const streams = dailyStreams(dateIso);
  return newGame(streams.cell, streams.value, 2);
}

export function newEndless(runSeedHex: string): EmberGame {
  const words = seedWords(`${runSeedHex}ember2048-endless-v1`);
  return newGame(xoshiro(words.slice(0, 4)), xoshiro(words.slice(4, 8)), 2);
}

export function moveGame(game: EmberGame, direction: Dir): { game: EmberGame; moved: boolean; spawnIndex: number | null } {
  const slid = slide(game.board, direction);
  if (!slid.changed) return { game, moved: false, spawnIndex: null };
  const next: EmberGame = {
    ...game,
    board: slid.board,
    score: game.score + slid.gain,
    moves: game.moves + 1,
    undo: snapshot(game),
    cell: copyState(game.cell),
    value: copyState(game.value),
  };
  const placed = spawn(next);
  return { game: next, moved: true, spawnIndex: placed?.index ?? null };
}

export function undoGame(game: EmberGame): { game: EmberGame; ok: boolean } {
  if (!game.undo) return { game, ok: false };
  const snap = game.undo;
  return {
    ok: true,
    game: {
      ...game,
      board: snap.board.slice(),
      score: snap.score,
      moves: snap.moves,
      spawns: snap.spawns,
      cell: copyState(snap.cell),
      value: copyState(snap.value),
      undo: null,
      undosUsed: game.undosUsed + 1,
    },
  };
}

export function spawnValueSequence(dateIso: string, count: number): number[] {
  const stream = dailyStreams(dateIso).value;
  const values: number[] = [];
  for (let i = 0; i < count; i++) values.push(uniform(stream, 10) === 0 ? 4 : 2);
  return values;
}

/** Hard lower bound on moves, ported from the reference `move_floor`. */
export function moveFloor(dateIso: string): number {
  const target = targetValue(dateIso);
  const values = spawnValueSequence(dateIso, 600);
  let total = values[0]! + values[1]!;
  let moves = 0;
  while (total < target) {
    moves += 1;
    total += values[1 + moves]!;
  }
  return moves + 1;
}

export function parMoves(dateIso: string): number {
  return moveFloor(dateIso) + (PAR_SLACK[targetValue(dateIso)] ?? 20);
}

/**
 * One seal for finishing, one for within par, one for a clean first attempt.
 * UI, share text and the clear video all read this count.
 */
export function sealCount(moves: number, par: number | null, undos: number, attempt: number): number {
  const within = par != null && moves <= par;
  const clean = within && undos === 0 && attempt === 1;
  return 1 + (within ? 1 : 0) + (clean ? 1 : 0);
}

export function drawU32s(state: XoshiroState, count: number): number[] {
  const copy = copyState(state);
  const out: number[] = [];
  for (let i = 0; i < count; i++) out.push(nextU32(copy));
  return out;
}

export function randomSeedHex(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
