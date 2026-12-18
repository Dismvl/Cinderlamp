import type { PuzzleId } from "../core/daily";
import type { AnyProgress, DailyTrio } from "../core/persist";
import { puzzleDateFrom } from "../core/time";
import {
  checkCandles,
  checkLanterns,
  checkPanes,
  giveUpProgress,
  hintCandles,
  hintLanterns,
  hintPanes,
  moveCandle,
  redoProgress,
  paintPanes,
  setBrush,
  setLanternMode,
  tapLantern,
  tapPanes,
  toggleCandleNote,
  undoProgress,
} from "./progress";
import { allowance, commitProgress, getSave, now, setSheet, showToast } from "./store";

export function playContext(id?: PuzzleId): { id: PuzzleId; daily: DailyTrio; prog: AnyProgress } | null {
  const save = getSave();
  const today = puzzleDateFrom(now());
  const puzzle = id ?? null;
  if (!puzzle) return null;
  const daily = save.dailies[today];
  const prog = save.progress[`${today}:${puzzle}`];
  if (!daily || !prog) return null;
  return { id: puzzle, daily, prog };
}

export function runUndo(id: PuzzleId): void {
  const ctx = playContext(id);
  if (!ctx || ctx.prog.status !== "in_progress") return;
  commitProgress(id, undoProgress(ctx.prog));
}

export function runRedo(id: PuzzleId): void {
  const ctx = playContext(id);
  if (!ctx || ctx.prog.status !== "in_progress") return;
  commitProgress(id, redoProgress(ctx.prog));
}

export function runCheck(id: PuzzleId): void {
  const ctx = playContext(id);
  if (!ctx || ctx.prog.status !== "in_progress") return;
  const live = getSave().settings.panesLiveCheck;
  if (id === "panes" && "fills" in ctx.prog) {
    const out = checkPanes(ctx.daily.panes, ctx.prog, live);
    commitProgress(id, out.prog, out.message || undefined);
  } else if (id === "lanterns" && "cells" in ctx.prog) {
    const out = checkLanterns(ctx.daily.lanterns, ctx.prog);
    commitProgress(id, out.prog, out.message || undefined);
  } else if ("placed" in ctx.prog) {
    const out = checkCandles(ctx.daily.candles, ctx.prog);
    commitProgress(id, out.prog, out.message || undefined);
  }
}

export function runHint(id: PuzzleId, mode: "peek" | "reveal"): void {
  const ctx = playContext(id);
  if (!ctx || ctx.prog.status !== "in_progress") return;
  const cap = allowance();
  const t = Date.now();
  if (id === "panes" && "fills" in ctx.prog) {
    const out = hintPanes(ctx.daily.panes, ctx.prog, mode, t, cap);
    if (out.blocked) return;
    commitProgress(id, out.prog);
    setSheet(null);
  } else if (id === "lanterns" && "cells" in ctx.prog) {
    const out = hintLanterns(ctx.daily.lanterns, ctx.prog, mode, t, cap);
    if (out.blocked) return;
    commitProgress(id, out.prog);
    setSheet(null);
  } else if ("placed" in ctx.prog) {
    const out = hintCandles(ctx.daily.candles, ctx.prog, mode, t, cap);
    if (out.blocked) return;
    commitProgress(id, out.prog);
    setSheet(null);
  }
}

export function runGiveUp(id: PuzzleId): void {
  const ctx = playContext(id);
  if (!ctx) return;
  const next = giveUpProgress(ctx.prog);
  if (!next) {
    showToast("Reveal the board is available after 3 minutes.");
    return;
  }
  commitProgress(id, next);
}

export function runTapPanes(r: number, c: number): void {
  const ctx = playContext("panes");
  if (!ctx || !("fills" in ctx.prog)) return;
  commitProgress("panes", tapPanes(ctx.daily.panes, ctx.prog, r, c, Date.now()));
}

export function runFillPanes(r: number, c: number, color: number): void {
  const ctx = playContext("panes");
  if (!ctx || !("fills" in ctx.prog)) return;
  commitProgress("panes", paintPanes(ctx.daily.panes, ctx.prog, r, c, color, Date.now()));
}

export function runPaintPanes(r: number, c: number, color: number): void {
  const ctx = playContext("panes");
  if (!ctx || !("fills" in ctx.prog)) return;
  const current = ctx.prog.fills[r]?.[c] ?? null;
  commitProgress("panes", paintPanes(ctx.daily.panes, ctx.prog, r, c, current === color ? null : color, Date.now()));
}

export function runClearPanes(r: number, c: number): void {
  const ctx = playContext("panes");
  if (!ctx || !("fills" in ctx.prog)) return;
  commitProgress("panes", paintPanes(ctx.daily.panes, ctx.prog, r, c, null, Date.now()));
}

export function runBrush(color: number): void {
  const ctx = playContext("panes");
  if (!ctx || !("brush" in ctx.prog)) return;
  commitProgress("panes", setBrush(ctx.prog, color));
}

export function runTapLantern(r: number, c: number): void {
  const ctx = playContext("lanterns");
  if (!ctx || !("cells" in ctx.prog)) return;
  commitProgress("lanterns", tapLantern(ctx.daily.lanterns, ctx.prog, r, c, Date.now()));
}

export function runLanternMode(mode: "place" | "mark"): void {
  const ctx = playContext("lanterns");
  if (!ctx || !("mode" in ctx.prog)) return;
  commitProgress("lanterns", setLanternMode(ctx.prog, mode));
}

export function runMoveCandle(id: string, hour: number, liftIfSame: boolean): void {
  const ctx = playContext("candles");
  if (!ctx || !("placed" in ctx.prog)) return;
  commitProgress("candles", moveCandle(ctx.daily.candles, ctx.prog, id, hour, Date.now(), liftIfSame));
}

export function runCandleNote(id: string, hour: number): void {
  const ctx = playContext("candles");
  if (!ctx || !("notes" in ctx.prog)) return;
  commitProgress("candles", toggleCandleNote(ctx.prog, id, hour));
}
