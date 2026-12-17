export interface TileTier {
  at: number;
  bg: string;
  text: string;
}

const INK = "#17111F";
const FOG = "#EEF4EF";

const GLOW: TileTier[] = [
  { at: 2, bg: "#152833", text: FOG },
  { at: 4, bg: "#1E3644", text: FOG },
  { at: 8, bg: "#274838", text: FOG },
  { at: 16, bg: "#7DCAA0", text: INK },
  { at: 32, bg: "#F3A97A", text: INK },
  { at: 64, bg: "#F9DC58", text: INK },
  { at: 128, bg: "#F2C879", text: INK },
  { at: 256, bg: "#E7A08A", text: INK },
  { at: 512, bg: "#C9B6F0", text: INK },
  { at: 1024, bg: "#94E2E1", text: INK },
  { at: 2048, bg: "#F6EEE6", text: INK },
];

const HEARTH: TileTier[] = [
  { at: 2, bg: "#241A12", text: FOG },
  { at: 4, bg: "#2E2218", text: FOG },
  { at: 8, bg: "#3A2C1C", text: FOG },
  { at: 16, bg: "#C4A574", text: INK },
  { at: 32, bg: "#E7B872", text: INK },
  { at: 64, bg: "#F3C98A", text: INK },
  { at: 128, bg: "#F6D78A", text: INK },
  { at: 256, bg: "#E7A08A", text: INK },
  { at: 512, bg: "#E8C4B0", text: INK },
  { at: 1024, bg: "#F0D8C4", text: INK },
  { at: 2048, bg: "#F6EEE6", text: INK },
];

const SKINS: Record<string, TileTier[]> = {
  "skin:ember-glow": GLOW,
  "skin:ember-hearth": HEARTH,
};

export function tiersFor(assetRef: string): TileTier[] {
  return SKINS[assetRef] ?? GLOW;
}

export function tierFor(assetRef: string, value: number): TileTier {
  const tiers = tiersFor(assetRef);
  let chosen = tiers[0]!;
  for (const tier of tiers) {
    if (value >= tier.at) chosen = tier;
  }
  return chosen;
}

export function contrastRatio(bg: string, text: string): number {
  const L1 = luminance(bg);
  const L2 = luminance(text);
  const [hi, lo] = L1 > L2 ? [L1, L2] : [L2, L1];
  return (hi + 0.05) / (lo + 0.05);
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}
