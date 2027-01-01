import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { puzzleDateFrom } from "../src/core/time";
import { newDaily, parMoves, sealCount } from "../src/games/ember/engine";
import { dayForDate } from "../src/games/almanac/content";
import { generateDaily } from "../src/games/mirrorwick/daily";
import { packedDaily } from "../src/games/starpeaks/content";
import { emptyAccount, isAdFree } from "../src/hub/account";
import { CATALOG } from "../src/hub/catalog";

describe("ember seals", () => {
  it("counts a clean first clear as three and feeds that single number", () => {
    expect(sealCount(117, 137, 0, 1)).toBe(3);
    expect(sealCount(136, 137, 0, 1)).toBe(3);
    expect(sealCount(137, 137, 1, 1)).toBe(2);
    expect(sealCount(138, 137, 0, 1)).toBe(1);
    expect(sealCount(100, 137, 0, 2)).toBe(2);
  });
});

describe("ad-free membership", () => {
  it("is true for All-Access and for a per-game No Ads owner", () => {
    const member = { ...emptyAccount(), isAllAccessMember: true, annual: false };
    const annual = { ...emptyAccount(), isAllAccessMember: true, annual: true };
    const ember = { ...emptyAccount(), perks: ["no-ads:ember"] };
    expect(isAdFree(member, "ember")).toBe(true);
    expect(isAdFree(member, "almanac")).toBe(true);
    expect(isAdFree(annual, "mirrorwick")).toBe(true);
    expect(isAdFree(ember, "ember")).toBe(true);
    expect(isAdFree(ember, "almanac")).toBe(false);
    expect(isAdFree(emptyAccount(), "ember")).toBe(false);
  });
});

describe("one 03:00 rollover", () => {
  it("uses the same local date for every daily", () => {
    const before = new Date(2026, 11, 18, 2, 59, 0);
    const after = new Date(2026, 11, 18, 3, 0, 0);
    const yesterday = puzzleDateFrom(before);
    const today = puzzleDateFrom(after);
    expect(yesterday).toBe("2026-12-17");
    expect(today).toBe("2026-12-18");
    expect(generateDaily(yesterday).room).toEqual(generateDaily("2026-12-17").room);
    expect(newDaily(today).board).toEqual(newDaily("2026-12-18").board);
    expect(packedDaily(today)?.layout).toBe(packedDaily("2026-12-18")?.layout);
    expect(dayForDate(today).theme_title).toBe(dayForDate("2026-12-18").theme_title);
    expect(parMoves(yesterday)).toBe(parMoves("2026-12-17"));
  });
});

describe("colourblind flags", () => {
  it("keeps Dusk Almanac off and the three card backs on", () => {
    const flag = (id: string) => CATALOG.find((item) => item.id === id)?.cvdSafe;
    expect(flag("hub_theme.dusk_almanac")).toBe(false);
    expect(flag("starpeaks_card_back.astral_brass")).toBe(true);
    expect(flag("starpeaks_card_back.pressed_fern")).toBe(true);
    expect(flag("starpeaks_card_back.silver_crescent")).toBe(true);
    let specRaw: string | null = null;
    try {
      specRaw = readFileSync("hub-v1-specs/customization-catalog.json", "utf8");
    } catch {
      specRaw = null;
    }
    if (!specRaw) return;
    const spec = JSON.parse(specRaw) as { items: { id: string; cvd_safe_verified: boolean }[] };
    for (const item of CATALOG) {
      const row = spec.items.find((entry) => entry.id === item.id);
      if (!row) continue;
      expect(row.cvd_safe_verified, item.id).toBe(item.cvdSafe);
    }
  });
});
