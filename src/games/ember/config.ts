import type { Weekday } from "../../core/time";

/**
 * Ember 2048 rules. One file so a later spec can retune spawns, targets, and the free undo.
 * Daily boards share a spawn stream: mulberry32 seeded with localSeed("ember", date).
 * Each spawn draws a cell, then a value. A value below spawnTwoChance is a 2, otherwise a 4.
 */
export const EMBER = {
  size: 4,
  spawnTwoChance: 0.9,
  freeUndos: 1,
  slideMs: 140,
  swipeThreshold: 24,
  targets: {
    sun: 256,
    mon: 64,
    tue: 64,
    wed: 128,
    thu: 128,
    fri: 128,
    sat: 256,
  } satisfies Record<Weekday, number>,
} as const;

export function dailyTarget(weekday: Weekday): number {
  return EMBER.targets[weekday];
}
