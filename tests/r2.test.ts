import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BOARD_WELL } from "../src/core/themes";
import { planStuck } from "../src/games/mirrorwick/stuck";
import { QUIET_SLOT, shipsInRelease, slotNeedsQuietLine, visibleItems } from "../src/hub/catalog";

describe("wardrobe release gate", () => {
  it("shows signed-off items and hides the rest until debug", () => {
    const release = visibleItems("tile-skin", "ember", false).map((item) => item.name);
    expect(release).toEqual(["Ember (default)", "Paper Lantern Row"]);
    expect(release).not.toContain("Terracotta Hearth");
    const debug = visibleItems("tile-skin", "ember", true).map((item) => item.name);
    expect(debug).toContain("Terracotta Hearth");
    const vials = visibleItems("vial-style", "mirrorwick", false).map((item) => item.id);
    expect(vials).toEqual(["mirrorwick_vial_style.mirrorwick_default", "mirrorwick_vial_style.willow_lanterns"]);
    expect(visibleItems("vial-style", "mirrorwick", true).map((item) => item.id)).toContain("mirrorwick_vial_style.quiet_house");
    expect(visibleItems("theme", "hub", false).map((item) => item.name)).toEqual([
      "Mistlit Garden",
      "Lamplit Cabinet",
      "Cathedral Glass",
    ]);
    expect(visibleItems("theme", "hub", true).map((item) => item.name)).toContain("Dusk Almanac");
    expect(visibleItems("book-skin", "almanac", false).map((item) => item.name)).toContain("Gilded Herbarium");
    expect(visibleItems("book-skin", "almanac", false).map((item) => item.name)).not.toContain("Linen Folio");
    expect(slotNeedsQuietLine("tile-skin", "ember")).toBe(false);
    expect(slotNeedsQuietLine("vial-style", "mirrorwick")).toBe(false);
    expect(slotNeedsQuietLine("theme", "hub")).toBe(false);
    expect(slotNeedsQuietLine("card-back", "starpeaks")).toBe(false);
    expect(QUIET_SLOT).toBe("More styles are on the way");
    expect(slotNeedsQuietLine("tile-skin", "ember")).toBe(false);
    expect(shipsInRelease(visibleItems("tile-skin", "ember", true).find((item) => item.name === "Terracotta Hearth")!)).toBe(false);
    expect(visibleItems("book-skin", "almanac", false).some((item) => item.name.startsWith("Almanac Page"))).toBe(true);
  });
});

describe("stuck sheet affordability", () => {
  const base = { tokens: 0, lives: 4, firstStuck: false };
  it("matches modal states A through F", () => {
    expect(planStuck({ ...base, coins: 420, tokens: 3, freeRewinds: 2, added: false })).toMatchObject({ state: "A", primary: "pay", rewindSub: "Free · 2 of 2 left this level (3 on boss levels)" });
    expect(planStuck({ ...base, coins: 420, tokens: 2, freeRewinds: 0, added: false })).toMatchObject({ state: "B", rewindSub: "Uses 1 Step-Back token · you have 2" });
    expect(planStuck({ ...base, coins: 420, freeRewinds: 0, added: false }).rewindTitle).toBe("Rewind: Buy 3 & rewind · 150 coins");
    expect(planStuck({ ...base, coins: 420, freeRewinds: 0, added: false }).rewindTitle).not.toMatch(/50 Coins|· 50/);
    expect(planStuck({ ...base, coins: 90, freeRewinds: 0, added: false })).toMatchObject({ state: "C2", adLabel: "Watch a short ad" });
    expect(planStuck({ ...base, coins: 200, tokens: 3, lives: 5, freeRewinds: 2, added: false, firstStuck: true })).toMatchObject({
      state: "D",
      primary: "starter",
      rewindSub: "Free · 2 of 2 left this level",
      showStarter: true,
    });
    const ended = planStuck({ ...base, coins: 420, tokens: 2, lives: 3, freeRewinds: 0, added: true });
    expect(ended).toMatchObject({ state: "E", primary: "none", vialNote: "Vial already added", adLabel: null });
    expect(ended.rewindTitle).toBe("Rewind to before the stuck pour");
    expect(planStuck({ ...base, coins: 420, tokens: 2, lives: 0, freeRewinds: 0, added: false })).toMatchObject({
      state: "F",
      restartDisabled: true,
      showRefill: true,
      adLabel: "Watch a short ad",
    });
    const broke = planStuck({ ...base, coins: 0, freeRewinds: 0, added: false });
    expect(broke.vialAffordable).toBe(false);
    expect(broke.state).toBe("C2");
    expect(broke.adLabel).toBe("Watch a short ad");
  });
});

describe("board well", () => {
  it("keeps every game on #12202A", () => {
    expect(BOARD_WELL).toBe("#12202A");
    const css = readFileSync(new URL("../src/styles.css", import.meta.url).pathname, "utf8");
    expect(css).toMatch(/\.board-well\s*\{[^}]*background:\s*#12202A/);
  });
});
