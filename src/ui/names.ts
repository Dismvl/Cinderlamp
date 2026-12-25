import names from "../names.json";

export const PRODUCT = names.product;
export const PUZZLE_NAME = {
  panes: names.panes,
  lanterns: names.lanterns,
  candles: names.candles,
  districts: names.districts,
} as const;

export const AVENUE_NAME = {
  mirrorwick: names.mirrorwick,
  starpeaks: names.starpeaks,
  ember: names.ember,
  almanac: names.almanac,
  blockgame: names.blockgame,
} as const;

export function customizationName(key: string): string {
  const table = names.customizations as Record<string, string>;
  return table[key] ?? key;
}

export function achievementCopy(key: string): { name: string; detail: string } {
  const table = names.achievements as Record<string, { name: string; detail: string }>;
  return table[key] ?? { name: key, detail: "" };
}

export const BLURB = {
  panes: "Colour every pane so each joint's set is true.",
  lanterns: "Place every wisp where the lanterns say.",
  candles: "Light each candle across the right hours.",
  districts: "Weekend bonus.",
} as const;

export const INSTRUCTION = {
  panes: "Each bead lists the colours among the panes that touch it.",
  lanterns: "Each lantern's number is the walk, around the other lanterns, to its nearest wisp.",
  candles: "A candle burns for its length, in a row. Each hour must match its flame count.",
} as const;
