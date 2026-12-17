import type { CandlesBoard } from "../mechanics/candles";
import { candlesCheck, candlesHint } from "../mechanics/candles";
import { key, parse } from "../mechanics/grid";
import type { LanternsBoard } from "../mechanics/lanterns";
import { lanternsHint, lanternsSatisfied } from "../mechanics/lanterns";
import type { PanesBoard } from "../mechanics/panes";
import { jointState, panesHint, panesRulesMet, panesTouch } from "../mechanics/panes";
import type { PuzzleId } from "../core/daily";
import type { AnyProgress, CandlesProgress, DailyTrio, LanternsProgress, PanesProgress } from "../core/persist";
import { candleMoons, lanternMoons, panesMoons } from "../core/share";
import { REVEAL_BOARD_AFTER_MS } from "../core/seals";

function snap<T extends { past: string[]; future: string[] }>(prog: T): string {
  const { past: _past, future: _future, ...rest } = prog;
  return JSON.stringify(rest);
}

function remember<T extends { past: string[]; future: string[] }>(prev: T, next: T): T {
  const before = snap(prev);
  const after = snap({ ...next, past: prev.past, future: prev.future });
  if (before === after) return prev;
  return { ...next, past: [...prev.past, before].slice(-60), future: [] };
}

export function undoProgress<T extends { past: string[]; future: string[]; status: string }>(prog: T): T {
  if (!prog.past.length || prog.status !== "in_progress") return prog;
  const restored = JSON.parse(prog.past[prog.past.length - 1]!) as T;
  return { ...restored, past: prog.past.slice(0, -1), future: [...prog.future, snap(prog)] };
}

export function redoProgress<T extends { past: string[]; future: string[]; status: string }>(prog: T): T {
  if (!prog.future.length || prog.status !== "in_progress") return prog;
  const restored = JSON.parse(prog.future[prog.future.length - 1]!) as T;
  return { ...restored, future: prog.future.slice(0, -1), past: [...prog.past, snap(prog)] };
}

function base(): Pick<PanesProgress, "hints" | "reveals" | "mistakes" | "checks" | "activeMs" | "edits" | "solved" | "revealed" | "status" | "hintText" | "highlight" | "past" | "future"> {
  return {
    hints: 0,
    reveals: 0,
    mistakes: [],
    checks: 0,
    activeMs: 0,
    edits: [],
    solved: false,
    revealed: false,
    status: "in_progress",
    hintText: null,
    highlight: null,
    past: [],
    future: [],
  };
}

export function freshPanes(board: PanesBoard, live: boolean): PanesProgress {
  return {
    ...base(),
    fills: Array.from({ length: board.n }, () => Array<number | null>(board.n).fill(null)),
    locked: Array.from({ length: board.n }, () => Array<boolean>(board.n).fill(false)),
    cracks: [],
    liveCheckUsed: live,
    brush: 0,
    focus: { r: 0, c: 0 },
  };
}

export function freshLanterns(board: LanternsBoard): LanternsProgress {
  return {
    ...base(),
    cells: Array.from({ length: board.n }, () => Array<"w" | "x" | null>(board.n).fill(null)),
    locked: Array.from({ length: board.n }, () => Array<"w" | "empty" | null>(board.n).fill(null)),
    cracks: [],
    mode: "place",
  };
}

export function freshCandles(board: CandlesBoard): CandlesProgress {
  const placed: Record<string, number | null> = {};
  const locked: Record<string, boolean> = {};
  const notes: Record<string, number[]> = {};
  for (const candle of board.candles) {
    placed[candle.id] = null;
    locked[candle.id] = false;
    notes[candle.id] = [];
  }
  return { ...base(), placed, locked, notes, cracks: [] };
}

export function freshProgress(id: PuzzleId, daily: DailyTrio, live: boolean): AnyProgress {
  if (id === "panes") return freshPanes(daily.panes, live);
  if (id === "lanterns") return freshLanterns(daily.lanterns);
  return freshCandles(daily.candles);
}

function finishIf<T extends { solved: boolean; status: AnyProgress["status"] }>(prog: T, won: boolean): T {
  if (!won) return prog;
  return { ...prog, solved: true, status: "solved" };
}

export function setBrush(prog: PanesProgress, brush: number | null): PanesProgress {
  if (prog.status !== "in_progress") return prog;
  return { ...prog, brush: prog.brush === brush ? null : brush };
}

export function paintPanes(board: PanesBoard, prog: PanesProgress, r: number, c: number, color: number | null, t: number): PanesProgress {
  if (prog.status !== "in_progress" || prog.locked[r]?.[c]) return prog;
  if ((prog.fills[r]?.[c] ?? null) === color) return prog;
  const fills = prog.fills.map((row) => row.slice());
  fills[r]![c] = color;
  const next = finishIf(
    {
      ...prog,
      fills,
      highlight: null,
      edits: [...prog.edits, { item: key(r, c), state: color == null ? "" : String(color), t }],
    },
    panesRulesMet(board, fills),
  );
  return remember(prog, next);
}

export function tapPanes(board: PanesBoard, prog: PanesProgress, r: number, c: number, t: number): PanesProgress {
  if (prog.brush == null) {
    const cur = prog.fills[r]?.[c] ?? null;
    const next = cur == null ? 0 : cur + 1 >= board.k ? null : cur + 1;
    return paintPanes(board, prog, r, c, next, t);
  }
  const color = prog.fills[r]?.[c] === prog.brush ? null : prog.brush;
  return paintPanes(board, prog, r, c, color, t);
}

export function checkPanes(board: PanesBoard, prog: PanesProgress, liveOn: boolean): { prog: PanesProgress; message: string } {
  if (prog.status !== "in_progress") return { prog, message: "" };
  const mistakes = new Set(prog.mistakes);
  const cracks = new Set(prog.cracks);
  let newly = 0;
  for (let r = 0; r < board.n; r++) {
    for (let c = 0; c < board.n; c++) {
      const value = prog.fills[r]?.[c];
      if (value == null || value === board.sol[r]?.[c]) continue;
      const id = key(r, c);
      cracks.add(id);
      if (!mistakes.has(id)) {
        mistakes.add(id);
        newly += 1;
      }
    }
  }
  let next: PanesProgress = { ...prog, mistakes: [...mistakes], cracks: [...cracks], checks: prog.checks + 1 };
  if (panesRulesMet(board, prog.fills)) {
    next = finishIf(next, true);
    return { prog: remember(prog, next), message: "" };
  }
  const filled = prog.fills.every((row) => row.every((cell) => cell != null));
  let message = newly === 0 ? "Nothing new to mark" : newly === 1 ? "1 to look at again" : `${newly} to look at again`;
  if (filled) {
    const broken = board.clues.filter((clue) => jointState(board.n, clue, prog.fills) === "broken").length;
    message = liveOn ? `Not quite: ${broken} ${broken === 1 ? "joint is" : "joints are"} cracked` : "Not quite yet";
  }
  return { prog: remember(prog, next), message };
}

export function hintPanes(board: PanesBoard, prog: PanesProgress, mode: "peek" | "reveal", t: number, allowance: number): { prog: PanesProgress; blocked: boolean } {
  if (prog.status !== "in_progress") return { prog, blocked: false };
  if (prog.hints >= allowance) return { prog, blocked: true };
  const hint = panesHint(board, prog.fills);
  const fills = prog.fills.map((row) => row.slice());
  const locked = prog.locked.map((row) => row.slice());
  const edits = [...prog.edits];
  const reveals = prog.reveals + (mode === "reveal" ? 1 : 0);
  if (mode === "reveal" && hint.color != null && hint.kind !== "wrong" && hint.kind !== "none" && hint.kind !== "exclude") {
    const cells =
      hint.kind === "single" && hint.joint
        ? panesTouch(board.n, hint.joint.r, hint.joint.c)
        : hint.cell
          ? [key(hint.cell.r, hint.cell.c)]
          : [];
    for (const id of cells) {
      const [r, c] = parse(id);
      if (locked[r]?.[c]) continue;
      fills[r]![c] = hint.color;
      locked[r]![c] = true;
      edits.push({ item: id, state: String(hint.color), t });
    }
  }
  const highlight = hint.cell ? key(hint.cell.r, hint.cell.c) : hint.joint ? `joint:${hint.joint.r},${hint.joint.c}` : null;
  const next = finishIf(
    { ...prog, fills, locked, edits, reveals, hints: prog.hints + 1, hintText: hint.text, highlight },
    panesRulesMet(board, fills),
  );
  return { prog: remember(prog, next), blocked: false };
}

export function tapLantern(board: LanternsBoard, prog: LanternsProgress, r: number, c: number, t: number): LanternsProgress {
  if (prog.status !== "in_progress" || prog.locked[r]?.[c]) return prog;
  const cells = prog.cells.map((row) => row.slice());
  const cur = cells[r]?.[c] ?? null;
  let nextCell: "w" | "x" | null = cur;
  let edit: string | null = null;
  if (prog.mode === "mark") {
    if (cur === "w") return prog;
    nextCell = cur === "x" ? null : "x";
  } else if (cur === "w") {
    nextCell = null;
    edit = "";
  } else {
    nextCell = "w";
    edit = "w";
  }
  cells[r]![c] = nextCell;
  const edits = edit == null ? prog.edits : [...prog.edits, { item: key(r, c), state: edit, t }];
  const next = finishIf({ ...prog, cells, edits, highlight: null }, lanternsSatisfied(board, cells));
  return remember(prog, next);
}

export function setLanternMode(prog: LanternsProgress, mode: "place" | "mark"): LanternsProgress {
  if (prog.status !== "in_progress") return prog;
  return { ...prog, mode };
}

export function checkLanterns(board: LanternsBoard, prog: LanternsProgress): { prog: LanternsProgress; message: string } {
  if (prog.status !== "in_progress") return { prog, message: "" };
  const sol = new Set(board.sol.map(([r, c]) => key(r, c)));
  const mistakes = new Set(prog.mistakes);
  const cracks = new Set(prog.cracks);
  let newly = 0;
  for (let r = 0; r < board.n; r++) {
    for (let c = 0; c < board.n; c++) {
      const id = key(r, c);
      const value = prog.cells[r]?.[c] ?? null;
      const wrong = (value === "w" && !sol.has(id)) || (value === "x" && sol.has(id));
      if (!wrong) continue;
      cracks.add(id);
      if (!mistakes.has(id)) {
        mistakes.add(id);
        newly += 1;
      }
    }
  }
  let next: LanternsProgress = { ...prog, mistakes: [...mistakes], cracks: [...cracks], checks: prog.checks + 1 };
  if (lanternsSatisfied(board, prog.cells)) {
    next = finishIf(next, true);
    return { prog: remember(prog, next), message: "" };
  }
  const message = newly === 0 ? "Nothing new to mark" : newly === 1 ? "1 to look at again" : `${newly} to look at again`;
  return { prog: remember(prog, next), message };
}

export function hintLanterns(board: LanternsBoard, prog: LanternsProgress, mode: "peek" | "reveal", t: number, allowance: number): { prog: LanternsProgress; blocked: boolean } {
  if (prog.status !== "in_progress") return { prog, blocked: false };
  if (prog.hints >= allowance) return { prog, blocked: true };
  const hint = lanternsHint(board, prog.cells);
  const cells = prog.cells.map((row) => row.slice());
  const locked = prog.locked.map((row) => row.slice());
  const edits = [...prog.edits];
  const reveals = prog.reveals + (mode === "reveal" ? 1 : 0);
  if (mode === "reveal" && hint.cell && hint.place && hint.kind !== "wrong" && hint.kind !== "none" && hint.kind !== "trial") {
    const { r, c } = hint.cell;
    if (!locked[r]?.[c]) {
      if (hint.place === "wraith") {
        cells[r]![c] = "w";
        locked[r]![c] = "w";
        edits.push({ item: key(r, c), state: "w", t });
      } else {
        if (cells[r]?.[c] === "w") edits.push({ item: key(r, c), state: "", t });
        cells[r]![c] = "x";
        locked[r]![c] = "empty";
      }
    }
  }
  const next = finishIf(
    {
      ...prog,
      cells,
      locked,
      edits,
      reveals,
      hints: prog.hints + 1,
      hintText: hint.text,
      highlight: hint.cell ? key(hint.cell.r, hint.cell.c) : null,
    },
    lanternsSatisfied(board, cells),
  );
  return { prog: remember(prog, next), blocked: false };
}

export function moveCandle(board: CandlesBoard, prog: CandlesProgress, id: string, hour: number, t: number, liftIfSame: boolean): CandlesProgress {
  if (prog.status !== "in_progress" || prog.locked[id]) return prog;
  const spec = board.candles.find((candle) => candle.id === id);
  if (!spec) return prog;
  const start = Math.max(0, Math.min(hour, board.hours - spec.len));
  const current = prog.placed[id] ?? null;
  if (current === start && !liftIfSame) return prog;
  const placed = { ...prog.placed };
  const state = current === start ? "" : String(start);
  placed[id] = current === start ? null : start;
  const edits = [...prog.edits, { item: id, state, t }];
  const starts: Record<string, number> = {};
  let full = true;
  for (const candle of board.candles) {
    const value = placed[candle.id];
    if (value == null) full = false;
    else starts[candle.id] = value;
  }
  const next = finishIf({ ...prog, placed, edits, highlight: null }, full && candlesCheck(board, starts));
  return remember(prog, next);
}

export function toggleCandleNote(prog: CandlesProgress, id: string, hour: number): CandlesProgress {
  if (prog.status !== "in_progress" || prog.locked[id]) return prog;
  const notes = { ...prog.notes };
  const list = new Set(notes[id] ?? []);
  if (list.has(hour)) list.delete(hour);
  else list.add(hour);
  notes[id] = [...list].sort((a, b) => a - b);
  return { ...prog, notes };
}

export function checkCandles(board: CandlesBoard, prog: CandlesProgress): { prog: CandlesProgress; message: string } {
  if (prog.status !== "in_progress") return { prog, message: "" };
  const mistakes = new Set(prog.mistakes);
  const cracks = new Set(prog.cracks);
  let newly = 0;
  for (const candle of board.candles) {
    const value = prog.placed[candle.id];
    if (value == null || value === board.sol[candle.id]) continue;
    cracks.add(candle.id);
    if (!mistakes.has(candle.id)) {
      mistakes.add(candle.id);
      newly += 1;
    }
  }
  const starts: Record<string, number> = {};
  let full = true;
  for (const candle of board.candles) {
    const value = prog.placed[candle.id];
    if (value == null) full = false;
    else starts[candle.id] = value;
  }
  let next: CandlesProgress = { ...prog, mistakes: [...mistakes], cracks: [...cracks], checks: prog.checks + 1 };
  if (full && candlesCheck(board, starts)) {
    next = finishIf(next, true);
    return { prog: remember(prog, next), message: "" };
  }
  const message = full ? "Not quite yet" : newly === 0 ? "Nothing new to mark" : newly === 1 ? "1 to look at again" : `${newly} to look at again`;
  return { prog: remember(prog, next), message };
}

export function hintCandles(board: CandlesBoard, prog: CandlesProgress, mode: "peek" | "reveal", t: number, allowance: number): { prog: CandlesProgress; blocked: boolean } {
  if (prog.status !== "in_progress") return { prog, blocked: false };
  if (prog.hints >= allowance) return { prog, blocked: true };
  const hint = candlesHint(board, prog.placed);
  const placed = { ...prog.placed };
  const locked = { ...prog.locked };
  const edits = [...prog.edits];
  const reveals = prog.reveals + (mode === "reveal" ? 1 : 0);
  if (mode === "reveal" && hint.candle && hint.start != null && hint.kind !== "wrong" && hint.kind !== "none" && !locked[hint.candle]) {
    placed[hint.candle] = hint.start;
    locked[hint.candle] = true;
    edits.push({ item: hint.candle, state: String(hint.start), t });
  }
  const starts: Record<string, number> = {};
  let full = true;
  for (const candle of board.candles) {
    const value = placed[candle.id];
    if (value == null) full = false;
    else starts[candle.id] = value;
  }
  const next = finishIf(
    {
      ...prog,
      placed,
      locked,
      edits,
      reveals,
      hints: prog.hints + 1,
      hintText: hint.text,
      highlight: hint.candle ?? (hint.hour != null ? `hour:${hint.hour}` : null),
    },
    full && candlesCheck(board, starts),
  );
  return { prog: remember(prog, next), blocked: false };
}

export function giveUpProgress<T extends AnyProgress>(prog: T): T | null {
  if (prog.status !== "in_progress" || prog.activeMs < REVEAL_BOARD_AFTER_MS) return null;
  return { ...prog, revealed: true, solved: false, status: "revealed" };
}

export function moonRow(id: PuzzleId, daily: DailyTrio, prog: AnyProgress): string[] {
  if (prog.status === "revealed") {
    if (id === "panes") return Array(daily.panes.n).fill("💡");
    if (id === "lanterns") return Array(daily.lanterns.k).fill("💡");
    return daily.candles.candles.map(() => "💡");
  }
  if (id === "panes" && "fills" in prog) {
    const locked: string[] = [];
    prog.locked.forEach((row, r) => row.forEach((cell, c) => cell && locked.push(key(r, c))));
    return panesMoons(daily.panes.n, daily.panes.n, prog.edits, locked);
  }
  if (id === "lanterns" && "cells" in prog) {
    const locked: string[] = [];
    prog.locked.forEach((row, r) => row.forEach((cell, c) => cell === "w" && locked.push(key(r, c))));
    return lanternMoons(daily.lanterns.k, prog.edits, locked);
  }
  if ("placed" in prog) {
    const locked = daily.candles.candles.filter((candle) => prog.locked[candle.id]).map((candle) => candle.id);
    return candleMoons(daily.candles.candles.map((candle) => candle.id), prog.edits, locked);
  }
  return [];
}
