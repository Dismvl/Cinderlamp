import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio, tierFor } from "../src/games/ember/skins";
import { itemById } from "../src/hub/catalog";

const tokens = JSON.parse(readFileSync("hub-v1-specs/style-v2/style-v2-tokens.json", "utf8")) as {
  themes: {
    ember2048: {
      cvd_safe_verified: boolean;
      tiles: Record<string, string>;
      tileInk: Record<string, string>;
      colours: { board: string };
    };
  };
};

const LADDER = ["t2", "t4", "t8", "t16", "t32", "t64", "t128", "t256", "t512", "t1024", "t2048", "t4096"];

describe("signature themes", () => {
  it("ships all five signature themes as verified wardrobe items", () => {
    for (const id of [
      "mirrorwick_vial_style.willow_lanterns",
      "starpeaks_card_back.snowberry_night",
      "ember2048_tile_skin.paper_lantern_row",
      "almanac_book_skin.fern_ink",
      "block_piece_style.kindled_coal_bed",
    ]) {
      const item = itemById(id);
      expect(item?.cvdSafe).toBe(true);
      expect(item?.priceUsd ?? 0).toBeGreaterThanOrEqual(1.99);
      expect(item?.priceUsd ?? 0).toBeLessThanOrEqual(2.99);
    }
  });

  it("uses the Paper Lantern Row fills, 32-tile light ink, and brass rim", () => {
    const theme = tokens.themes.ember2048;
    expect(theme.cvd_safe_verified).toBe(true);
    expect(theme.tileInk.t32).toBe("#FFF8EE");
    for (const key of LADDER) {
      const value = Number(key.slice(1));
      const tier = tierFor("ember2048_tile_skin.paper_lantern_row", value);
      expect(tier.fill).toBe(theme.tiles[key]);
      expect(tier.ink).toBe(theme.tileInk[key]);
      expect(contrastRatio(tier.ink, tier.fill)).toBeGreaterThanOrEqual(4.5);
      if (value >= 128) expect(tier.rim).toBe("#E0C99C");
    }
    expect(contrastRatio("#E0C99C", theme.colours.board)).toBeGreaterThanOrEqual(3);
  });
});
