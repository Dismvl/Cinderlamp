import type { Seals } from "./persist";

export interface SealInput {
  solved: boolean;
  revealed: boolean;
  hints: number;
  mistakes: number;
  reveals: number;
  /** Pondstones only. True if live check was on at any moment. */
  liveCheckUsed: boolean;
  activeMs: number;
  parMs: number;
  kind: "panes" | "lanterns" | "candles";
}

/** Solved, Clean, Swift. Live check never creates a mistake; it only blocks Clean on panes. */
export function sealsFor(input: SealInput): Seals {
  if (!input.solved || input.revealed) return { solved: false, clean: false, swift: false };
  const liveOk = input.kind !== "panes" || !input.liveCheckUsed;
  const clean = input.hints === 0 && input.mistakes === 0 && liveOk;
  const swift = input.reveals === 0 && input.parMs > 0 && input.activeMs <= input.parMs;
  return { solved: true, clean, swift };
}

export const REVEAL_BOARD_AFTER_MS = 180_000;

/** Encoded caps. No ad is served; a completed ad would add one hint, up to these limits. */
export const HINT_CAPS = {
  freePerBoard: 1,
  adsPerBoard: 2,
  adsPerDay: 6,
  freeMaxWithAds: 3,
} as const;

export function hintAllowance(opts: { member: boolean; adsWatchedOnBoard: number }): number {
  if (opts.member) return Number.POSITIVE_INFINITY;
  return HINT_CAPS.freePerBoard + Math.min(Math.max(0, opts.adsWatchedOnBoard), HINT_CAPS.adsPerBoard);
}
