import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio, tierFor } from "../src/games/ember/skins";

const recorded = JSON.parse(readFileSync("hub-v1-specs/style-v2/checks/theme-checks.json", "utf8")) as {
  ember2048: { adjacent2048: { result: string; adjacentPairs: Record<string, Record<string, number>> }; cvd_safe_verified: boolean };
};

const TILES = {
  t2: "#F9F4EC", t4: "#DBB070", t8: "#FEF2E7", t16: "#EFAD6C", t32: "#B25900", t64: "#F89A72",
  t128: "#B4552D", t256: "#571A00", t512: "#92634F", t1024: "#521E34", t2048: "#654790", t4096: "#1E1830",
} as const;
const INKS = {
  t2: "#2B2118", t4: "#2B2118", t8: "#2B2118", t16: "#2B2118", t32: "#FFF8EE", t64: "#1E140D",
  t128: "#FFF8EE", t256: "#FFF8EE", t512: "#FFF3DA", t1024: "#FFE9B8", t2048: "#FFE9B8", t4096: "#FFE9B8",
} as const;
const LADDER = Object.keys(TILES) as (keyof typeof TILES)[];
const BOARD = "#211C2B";
const RIM = "#E0C99C";

type View = "normal" | "deut" | "prot" | "trit";

function hexRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lin(channel: number): number {
  const unit = channel / 255;
  return unit <= 0.04045 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
}

function view(hex: string, kind: View): [number, number, number] {
  const [r, g, b] = hexRgb(hex).map(lin) as [number, number, number];
  if (kind === "normal") return [r, g, b];
  const m = kind === "prot"
    ? [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]]
    : kind === "deut"
      ? [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]]
      : [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]];
  return m.map((row) => row[0]! * r + row[1]! * g + row[2]! * b) as [number, number, number];
}

function lab(rgb: [number, number, number]): [number, number, number] {
  const x = (0.4124564 * rgb[0] + 0.3575761 * rgb[1] + 0.1804375 * rgb[2]) / 0.95047;
  const y = 0.2126729 * rgb[0] + 0.7151522 * rgb[1] + 0.072175 * rgb[2];
  const z = (0.0193339 * rgb[0] + 0.119192 * rgb[1] + 0.9503041 * rgb[2]) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x), fy = f(y), fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function deltaE(a: string, b: string, kind: View): number {
  const [l1, a1, b1] = lab(view(a, kind));
  const [l2, a2, b2] = lab(view(b, kind));
  const c1 = Math.hypot(a1, b1), c2 = Math.hypot(a2, b2);
  const cBar = (c1 + c2) / 2;
  const g = 0.5 * (1 - Math.sqrt(cBar ** 7 / (cBar ** 7 + 25 ** 7)));
  const ap1 = (1 + g) * a1, ap2 = (1 + g) * a2;
  const cp1 = Math.hypot(ap1, b1), cp2 = Math.hypot(ap2, b2);
  const hp = (ap: number, bp: number) => {
    if (ap === 0 && bp === 0) return 0;
    const h = (Math.atan2(bp, ap) * 180) / Math.PI;
    return h >= 0 ? h : h + 360;
  };
  const hp1 = hp(ap1, b1), hp2 = hp(ap2, b2);
  const dL = l2 - l1, dC = cp2 - cp1;
  let dh = 0;
  if (cp1 * cp2 !== 0) {
    dh = hp2 - hp1;
    if (dh > 180) dh -= 360;
    if (dh < -180) dh += 360;
  }
  const dH = 2 * Math.sqrt(cp1 * cp2) * Math.sin((dh * Math.PI) / 360);
  const lBar = (l1 + l2) / 2, cpBar = (cp1 + cp2) / 2;
  let hBar = hp1 + hp2;
  if (cp1 * cp2 !== 0) {
    if (Math.abs(hp1 - hp2) > 180) hBar += hp1 + hp2 < 360 ? 360 : -360;
    hBar /= 2;
  }
  const t = 1 - 0.17 * Math.cos(((hBar - 30) * Math.PI) / 180) + 0.24 * Math.cos((2 * hBar * Math.PI) / 180)
    + 0.32 * Math.cos(((3 * hBar + 6) * Math.PI) / 180) - 0.2 * Math.cos(((4 * hBar - 63) * Math.PI) / 180);
  const dTheta = 30 * Math.exp(-(((hBar - 275) / 25) ** 2));
  const rc = 2 * Math.sqrt(cpBar ** 7 / (cpBar ** 7 + 25 ** 7));
  const sl = 1 + (0.015 * (lBar - 50) ** 2) / Math.sqrt(20 + (lBar - 50) ** 2);
  const sc = 1 + 0.045 * cpBar;
  const sh = 1 + 0.015 * cpBar * t;
  const rt = -Math.sin((2 * dTheta * Math.PI) / 180) * rc;
  return Math.sqrt((dL / sl) ** 2 + (dC / sc) ** 2 + (dH / sh) ** 2 + rt * (dC / sc) * (dH / sh));
}

describe("Paper Lantern Row 2048-adjacent", () => {
  it("keeps adjacent tiers at least 20 CIEDE2000 apart in every view", () => {
    expect(recorded.ember2048.adjacent2048.result).toBe("PASS");
    expect(recorded.ember2048.cvd_safe_verified).toBe(true);
    for (const [pair, views] of Object.entries(recorded.ember2048.adjacent2048.adjacentPairs)) {
      for (const [kind, value] of Object.entries(views)) {
        expect(value, `${pair} ${kind}`).toBeGreaterThanOrEqual(20);
      }
    }
    for (let i = 0; i < LADDER.length - 1; i++) {
      const a = TILES[LADDER[i]!]!;
      const b = TILES[LADDER[i + 1]!]!;
      expect(deltaE(a, b, "normal"), `${LADDER[i]}/${LADDER[i + 1]} normal`).toBeGreaterThanOrEqual(20);
    }
  });

  it("keeps numeral ink, board contrast, brass rim, and no red fills", () => {
    for (const key of LADDER) {
      const value = Number(key.slice(1));
      const tier = tierFor("ember2048_tile_skin.paper_lantern_row", value);
      expect(tier.fill).toBe(TILES[key]);
      expect(tier.ink).toBe(INKS[key]);
      expect(contrastRatio(INKS[key], TILES[key])).toBeGreaterThanOrEqual(4.5);
      const vsBoard = contrastRatio(TILES[key], BOARD);
      if (value < 128) expect(vsBoard).toBeGreaterThanOrEqual(3);
      else expect(tier.rim).toBe(RIM);
    }
    expect(contrastRatio(RIM, BOARD)).toBeGreaterThanOrEqual(3);
    for (const key of LADDER) {
      const [r, g, b] = hexRgb(TILES[key]).map((c) => c / 255) as [number, number, number];
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      const sat = max === 0 ? 0 : (max - min) / max;
      let hue = 0;
      if (max !== min) {
        if (max === r) hue = ((g - b) / (max - min)) % 6;
        else if (max === g) hue = (b - r) / (max - min) + 2;
        else hue = (r - g) / (max - min) + 4;
        hue *= 60;
        if (hue < 0) hue += 360;
      }
      expect((hue >= 345 || hue <= 12) && sat > 0.15, key).toBe(false);
    }
  });
});
