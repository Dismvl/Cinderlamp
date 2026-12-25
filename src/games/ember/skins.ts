import { emberRim } from "../../feel/tokens";

export interface TileTier {
  exp: number;
  value: number;
  stage: string;
  fill: string;
  ink: string;
  rim?: string;
}

/** Spec §2. Light tiles use dark ink. The spec's paper ink on the 64 tile is 3.4:1, so that tile keeps dark ink. */
export const GLOW: readonly TileTier[] = [
  { exp: 1, value: 2, stage: "Spark", fill: "#F8F4EC", ink: "#2B2118" },
  { exp: 2, value: 4, stage: "Ember", fill: "#EED9B8", ink: "#2B2118" },
  { exp: 3, value: 8, stage: "Wick", fill: "#F0C38E", ink: "#2B2118" },
  { exp: 4, value: 16, stage: "Candle", fill: "#EFA66A", ink: "#2B2118" },
  { exp: 5, value: 32, stage: "Taper", fill: "#E5884E", ink: "#1E140D" },
  { exp: 6, value: 64, stage: "Sconce", fill: "#D4683A", ink: "#1E140D" },
  { exp: 7, value: 128, stage: "Brazier", fill: "#B9502F", ink: "#FFF8EE" },
  { exp: 8, value: 256, stage: "Beacon", fill: "#9A3D2C", ink: "#FFF8EE" },
  { exp: 9, value: 512, stage: "Hearth", fill: "#7A2F33", ink: "#FFF3DA" },
  { exp: 10, value: 1024, stage: "Solarium", fill: "#592843", ink: "#FFE9B8" },
  { exp: 11, value: 2048, stage: "Sunburst", fill: "#33204A", ink: "#FFE9B8", rim: "#F2C14E" },
  { exp: 12, value: 4096, stage: "Eclipse", fill: "#1C1830", ink: "#FFE9B8", rim: "#F2C14E" },
];

const HEARTH: readonly TileTier[] = GLOW.map((tier) => reink(tier, tier.exp <= 5 ? shift(tier.fill, 12, -8, -18) : shift(tier.fill, 18, -6, -10)));

const FROST: readonly TileTier[] = GLOW.map((tier) => reink(tier, tier.exp <= 5 ? shift(tier.fill, -18, 4, 16) : shift(tier.fill, -12, 8, 18)));

const BRASS: readonly TileTier[] = GLOW.map((tier) => reink(tier, shift(tier.fill, 8, 6, -16)));

function reink(tier: TileTier, fill: string): TileTier {
  const candidates = [tier.ink, "#1E140D", "#2B2118", "#FFF8EE", "#FFE9B8"];
  let next = fill;
  let ink = candidates.find((candidate) => pairContrast(candidate, next) >= 4.5) ?? tier.ink;
  let guard = 0;
  while (pairContrast(ink, next) < 4.5 && guard < 24) {
    next = shift(next, -8, -8, -8);
    ink = candidates.find((candidate) => pairContrast(candidate, next) >= 4.5) ?? ink;
    guard += 1;
  }
  return { ...tier, fill: next, ink };
}

function pairContrast(foreground: string, background: string): number {
  const lighter = Math.max(luma(foreground), luma(background));
  const darker = Math.min(luma(foreground), luma(background));
  return (lighter + 0.05) / (darker + 0.05);
}

function luma(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  const channels = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((channel) => {
    const unit = channel / 255;
    return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

function shift(hex: string, dr: number, dg: number, db: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = clamp(((n >> 16) & 255) + dr);
  const g = clamp(((n >> 8) & 255) + dg);
  const b = clamp((n & 255) + db);
  return `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

function clamp(value: number): number {
  return Math.max(0, Math.min(255, value));
}

const PAPER: readonly TileTier[] = [
  { exp: 1, value: 2, stage: "Spark", fill: "#F9F4EC", ink: "#2B2118" },
  { exp: 2, value: 4, stage: "Spark", fill: "#DBB070", ink: "#2B2118" },
  { exp: 3, value: 8, stage: "Spark", fill: "#FEF2E7", ink: "#2B2118" },
  { exp: 4, value: 16, stage: "Spark", fill: "#EFAD6C", ink: "#2B2118" },
  { exp: 5, value: 32, stage: "Spark", fill: "#B25900", ink: "#FFF8EE" },
  { exp: 6, value: 64, stage: "Spark", fill: "#F89A72", ink: "#1E140D" },
  { exp: 7, value: 128, stage: "Ember", fill: "#B4552D", ink: "#FFF8EE", rim: "#E0C99C" },
  { exp: 8, value: 256, stage: "Flame", fill: "#571A00", ink: "#FFF8EE", rim: "#E0C99C" },
  { exp: 9, value: 512, stage: "Flame", fill: "#92634F", ink: "#FFF3DA", rim: "#E0C99C" },
  { exp: 10, value: 1024, stage: "Lantern", fill: "#521E34", ink: "#FFE9B8", rim: "#E0C99C" },
  { exp: 11, value: 2048, stage: "Lantern", fill: "#654790", ink: "#FFE9B8", rim: "#E0C99C" },
  { exp: 12, value: 4096, stage: "Lantern", fill: "#1E1830", ink: "#FFE9B8", rim: "#E0C99C" },
];

const SKINS: Record<string, readonly TileTier[]> = {
  "ember2048_tile_skin.ember_default": GLOW,
  "ember2048_tile_skin.paper_lantern_row": PAPER,
  "ember2048_tile_skin.terracotta_hearth": HEARTH,
  "ember2048_tile_skin.frosted_glass": FROST,
  "ember2048_tile_skin.brass_sconce": BRASS,
  "skin:ember-glow": GLOW,
};

export function tiersFor(assetRef: string): readonly TileTier[] {
  return SKINS[assetRef] ?? GLOW;
}

export function tierFor(assetRef: string, value: number): TileTier {
  const tiers = tiersFor(assetRef);
  let chosen = tiers[0]!;
  for (const tier of tiers) {
    if (value >= tier.value) chosen = tier;
  }
  if (assetRef === "ember2048_tile_skin.paper_lantern_row") {
    return chosen.value >= 128 ? { ...chosen, rim: "#E0C99C" } : chosen;
  }
  const rim = emberRim(chosen.value);
  return rim ? { ...chosen, rim } : chosen;
}

export function contrastRatio(foreground: string, background: string): number {
  const l1 = luminance(foreground);
  const l2 = luminance(background);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  const channels = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((channel) => {
    const unit = channel / 255;
    return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}
