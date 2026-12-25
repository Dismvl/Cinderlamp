/** Ember 2048, locked to ember-2048.md. Tune only here. */
export const EMBER = {
  size: 4,
  salt: "ember2048-v1",
  spawnFourChance: 0.1,
  dailyFreeUndos: 1,
  endlessFreeUndos: 3,
  endlessPaidUndo: 1,
  slideMs: 110,
  mergeMs: 90,
  spawnMs: 90,
  swipePx: 24,
  axisRatio: 1.4,
} as const;
