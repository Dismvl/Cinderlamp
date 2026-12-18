import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BOARD_WELL } from "../src/core/themes";
import { planStuck } from "../src/games/mirrorwick/stuck";
import { QUIET_SLOT, shipsInRelease, slotNeedsQuietLine, visibleItems } from "../src/hub/catalog";

describe("wardrobe release gate", () => {
  it("shows signed-off items and hides the rest until debug", () => {
    const release = visibleItems("tile-skin", "ember", false).map((item) => item.name);
    expect(release).toEqual(["Ember (default)"]);
    expect(release).not.toContain("Terracotta Hearth");
    const debug = visibleItems("tile-skin", "ember", true).map((item) => item.name);
    expect(debug).toContain("Terracotta Hearth");
    const vials = visibleItems("vial-style", "mirrorwick", false).map((item) => item.id);
    expect(vials).toEqual(["mirrorwick_vial_style.mirrorwick_default"]);
    expect(visibleItems("vial-style", "mirrorwick", true).map((item) => item.id)).toContain("mirrorwick_vial_style.quiet_house");
    expect(visibleItems("theme", "hub", false).map((item) => item.name)).toEqual([
      "Mistlit Garden",
      "Lamplit Cabinet",
      "Dusk Almanac",
      "Cathedral Glass",
    ]);
    expect(visibleItems("book-skin", "almanac", false).map((item) => item.name)).toContain("Gilded Herbarium");
    expect(visibleItems("book-skin", "almanac", false).map((item) => item.name)).not.toContain("Linen Folio");
    expect(slotNeedsQuietLine("tile-skin", "ember")).toBe(true);
    expect(slotNeedsQuietLine("vial-style", "mirrorwick")).toBe(true);
    expect(slotNeedsQuietLine("theme", "hub")).toBe(false);
    expect(slotNeedsQuietLine("card-back", "starpeaks")).toBe(false);
    expect(QUIET_SLOT).toBe("More styles are on the way");
    expect(shipsInRelease(visibleItems("tile-skin", "ember", true).find((item) => item.name === "Terracotta Hearth")!)).toBe(false);
    expect(visibleItems("book-skin", "almanac", false).some((item) => item.name.startsWith("Almanac Page"))).toBe(true);
  });
});

describe("stuck sheet affordability", () => {
  const base = { vialCost: 300, rewindCost: 50 };
  it("never makes an unaffordable spend the primary", () => {
    expect(planStuck({ ...base, coins: 0, freeRewinds: 2, added: false })).toMatchObject({ state: "A", primary: "rewind" });
    expect(planStuck({ ...base, coins: 300, freeRewinds: 2, added: false })).toMatchObject({ state: "B", primary: "vial" });
    expect(planStuck({ ...base, coins: 50, freeRewinds: 0, added: false })).toMatchObject({ state: "C1", primary: "rewind" });
    expect(planStuck({ ...base, coins: 0, freeRewinds: 0, added: false })).toMatchObject({ state: "C2", primary: "looking" });
    expect(planStuck({ ...base, coins: 300, freeRewinds: 0, added: false })).toMatchObject({ state: "D", primary: "vial" });
    expect(planStuck({ ...base, coins: 50, freeRewinds: 0, added: true })).toMatchObject({ state: "E", primary: "rewind" });
    expect(planStuck({ ...base, coins: 0, freeRewinds: 0, added: true })).toMatchObject({ state: "F", primary: "looking" });
    for (const plan of [
      planStuck({ ...base, coins: 0, freeRewinds: 2, added: false }),
      planStuck({ ...base, coins: 49, freeRewinds: 0, added: false }),
      planStuck({ ...base, coins: 0, freeRewinds: 0, added: true }),
    ]) {
      if (!plan.vialAffordable) expect(plan.primary).not.toBe("vial");
      if (!plan.rewindAffordable) expect(plan.primary).not.toBe("rewind");
    }
  });
});

describe("board well", () => {
  it("keeps every game on #12202A", () => {
    expect(BOARD_WELL).toBe("#12202A");
    const css = readFileSync(new URL("../src/styles.css", import.meta.url).pathname, "utf8");
    expect(css).toMatch(/\.board-well\s*\{[^}]*background:\s*#12202A/);
  });
});
