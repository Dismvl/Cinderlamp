import { PIECES, anyFit, comboMult, fits, multiBonus, type Game } from "../src/games/blockgame/engine";

const W_STRAND = 40;
const W_SCORE = 1;
const W_EMPTY = 0.35;
const W_TRANS = 1.1;
const W_HOLES = 3;
const W_BIG = 1.5;
const BIGS = ["O9", "I5_0", "I5_1", "R6_0", "R6_1"].map((id) => PIECES.find((piece) => piece.id === id)!.index);

function pop(mask: number): number {
  let n = 0;
  for (let bit = mask & 0xff; bit; bit >>= 1) n += bit & 1;
  return n;
}

function evalFull(board: readonly number[]): number {
  let empty = 0;
  let holes = 0;
  let trans = 0;
  for (let i = 0; i < 8; i++) empty += 8 - pop(board[i]!);
  for (let r = 0; r < 8; r++) {
    let prev = 1;
    for (let c = 0; c < 8; c++) {
      const v = (board[r]! >> c) & 1;
      if (v !== prev) trans += 1;
      prev = v;
    }
    if (!prev) trans += 1;
    for (let c = 0; c < 8; c++) {
      if ((board[r]! >> c) & 1) continue;
      const left = c === 0 || ((board[r]! >> (c - 1)) & 1) === 1;
      const right = c === 7 || ((board[r]! >> (c + 1)) & 1) === 1;
      const up = r === 0 || ((board[r - 1]! >> c) & 1) === 1;
      const down = r === 7 || ((board[r + 1]! >> c) & 1) === 1;
      if (left && right && up && down) holes += 1;
    }
  }
  for (let c = 0; c < 8; c++) {
    let prev = 1;
    for (let r = 0; r < 8; r++) {
      const v = (board[r]! >> c) & 1;
      if (v !== prev) trans += 1;
      prev = v;
    }
    if (!prev) trans += 1;
  }
  let big = 0;
  for (const id of BIGS) if (anyFit(board, id)) big += 1;
  return W_EMPTY * empty - W_TRANS * trans - W_HOLES * holes + W_BIG * big;
}

function apply(board: readonly number[], dew: readonly number[], pi: number, r: number, c: number): { board: number[]; dew: number[]; lines: number; bloom: number } {
  const next = board.slice();
  const piece = PIECES[pi]!;
  for (let k = 0; k < piece.h; k++) next[r + k] = next[r + k]! | (piece.rowmasks[k]! << c);
  let rowfull = 0;
  let colmask = 0xff;
  for (let i = 0; i < 8; i++) {
    if (next[i] === 0xff) rowfull |= 1 << i;
    colmask &= next[i]!;
  }
  const lines = pop(rowfull) + pop(colmask);
  let bloom = 0;
  const dewOut = dew.slice();
  if (lines) {
    for (let i = 0; i < 8; i++) {
      const mask = ((rowfull >> i) & 1) ? 0xff : colmask;
      bloom += pop(dew[i]! & next[i]! & mask);
      dewOut[i] = dew[i]! & ~mask;
      next[i] = next[i]! & ~mask;
    }
  }
  return { board: next, dew: dewOut, lines, bloom };
}

function gainOf(size: number, lines: number, bloom: number, emptyAfter: boolean, combo: { n: number }): number {
  let gain = size;
  if (lines) {
    combo.n += 1;
    const clear = 10 * lines + multiBonus(lines);
    gain += Math.floor(clear * comboMult(combo.n) + 0.5) + 25 * bloom;
    if (emptyAfter) gain += 300;
  } else combo.n = 0;
  return gain;
}

function dewMasks(game: Game): number[] {
  const dew = Array.from({ length: 8 }, () => 0);
  for (const idx of game.dew) dew[Math.floor(idx / 8)]! |= 1 << (idx % 8);
  return dew;
}

function placements(board: readonly number[], pi: number): [number, number][] {
  const piece = PIECES[pi]!;
  const out: [number, number][] = [];
  for (let r = 0; r + piece.h <= 8; r++) {
    for (let c = 0; c + piece.w <= 8; c++) if (fits(board, pi, r, c)) out.push([r, c]);
  }
  return out;
}

/** Casual (0) and strong (1) bots from blockgame_fast.c. Not shipped in the game. */
export function choose(game: Game, mode: 0 | 1): [number, number, number] | null {
  const tray = game.tray.map((piece) => (piece == null ? -1 : piece));
  const dew = dewMasks(game);
  if (mode === 0) {
    let best = -1e18;
    let slot = -1;
    let br = 0;
    let bc = 0;
    for (let s = 0; s < 3; s++) {
      const pi = tray[s]!;
      if (pi < 0) continue;
      for (const [r, c] of placements(game.board, pi)) {
        const applied = apply(game.board, dew, pi, r, c);
        const emptyAfter = applied.board.every((mask) => mask === 0);
        const combo = { n: game.combo };
        const gain = gainOf(PIECES[pi]!.size, applied.lines, applied.bloom, applied.lines ? emptyAfter : false, combo);
        const value = 10 * gain + evalFull(applied.board) * 0.3;
        if (value > best) {
          best = value;
          slot = s;
          br = r;
          bc = c;
        }
      }
    }
    return slot < 0 ? null : [slot, br, bc];
  }
  let mask = 0;
  for (let s = 0; s < 3; s++) if (tray[s]! >= 0) mask |= 1 << s;
  let bestSeq = -1e18;
  let bestSlot = -1;
  let bestR = 0;
  let bestC = 0;
  const dfs = (
    board: number[],
    dewNow: number[],
    rem: number,
    combo: number,
    acc: number,
    depth: number,
    firstSlot: number,
    firstR: number,
    firstC: number,
  ) => {
    let moved = false;
    for (let s = 0; s < 3; s++) {
      if ((rem & (1 << s)) === 0) continue;
      const pi = tray[s]!;
      for (const [r, c] of placements(board, pi)) {
        const applied = apply(board, dewNow, pi, r, c);
        const emptyAfter = applied.board.every((item) => item === 0);
        const comboBox = { n: combo };
        const gain = gainOf(PIECES[pi]!.size, applied.lines, applied.bloom, applied.lines ? emptyAfter : false, comboBox);
        const fs = depth === 0 ? s : firstSlot;
        const fr = depth === 0 ? r : firstR;
        const fc = depth === 0 ? c : firstC;
        moved = true;
        dfs(applied.board, applied.dew, rem & ~(1 << s), comboBox.n, acc + gain, depth + 1, fs, fr, fc);
      }
    }
    if (!moved && depth > 0) {
      let left = 0;
      for (let bit = rem; bit; bit >>= 1) left += bit & 1;
      const value = W_SCORE * acc + evalFull(board) - W_STRAND * left;
      if (value > bestSeq) {
        bestSeq = value;
        bestSlot = firstSlot;
        bestR = firstR;
        bestC = firstC;
      }
    }
  };
  dfs(game.board.slice(), dew, mask, game.combo, 0, 0, -1, 0, 0);
  return bestSlot < 0 ? null : [bestSlot, bestR, bestC];
}

export function playCasual(game: Game): void {
  for (let i = 0; i < 5000; i++) {
    const move = choose(game, 0);
    if (!move) break;
    game.place(move[0], move[1], move[2]);
  }
}
