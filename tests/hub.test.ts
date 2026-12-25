import { describe, expect, it } from "vitest";
import { emptySave, loadSave, writeSave, SAVE_KEY, type SaveV1 } from "../src/core/persist";
import { DEFAULT_SETTINGS } from "../src/core/persist";
import {
  claim,
  costFor,
  earn,
  emptyAccount,
  applyEvent,
  progressOf,
  selectCustomization,
  spend,
  spendFor,
  visibleAchievements,
  grantCustomization,
} from "../src/hub/account";
import { accessLabel, activeId, isUnlocked, isUnlockedEntry, themes, type Customization } from "../src/hub/catalog";
import { applyDailyClear } from "../src/hub/record";
import { emptyHub } from "../src/hub/state";
import { evaluateHubLight, hubSnapshot, mirrorwickForgive, singleStreak } from "../src/hub/light";
import { AVENUE_NAME } from "../src/ui/names";
import { memoryStorage } from "../src/game/store";
import { ACHIEVEMENTS, achievementById } from "../src/hub/account";
import { CATALOG } from "../src/hub/catalog";

const future: Customization = {
  id: "future-skin",
  slot: "ember2048_tile_skin",
  kind: "tile-skin",
  gameId: "ember",
  name: "Future",
  description: "A later skin.",
  unlock: "purchase",
  priceUsd: 2.49,
  default: false,
  cvdSafe: false,
  gate: "pack",
  annualIncluded: false,
  sort: 9,
};

describe("customization catalog", () => {
  it("keeps the four themes and their catalog names", () => {
    expect(themes().map((item) => item.name)).toEqual(["Mistlit Garden", "Lamplit Cabinet", "Dusk Almanac", "Cathedral Glass"]);
    for (const item of CATALOG) expect(item.name.length).toBeGreaterThan(0);
    expect(CATALOG).toHaveLength(26);
  });

  it("unlocks defaults, owned items, and the whole catalog for All-Access", () => {
    const plain = emptyAccount();
    expect(isUnlocked(plain, "hub_theme.mistlit_garden")).toBe(true);
    expect(isUnlocked(plain, "ember2048_tile_skin.ember_default")).toBe(true);
    expect(isUnlocked(plain, "ember2048_tile_skin.terracotta_hearth")).toBe(false);
    expect(isUnlocked(plain, "hub_theme.cathedral_glass")).toBe(false);
    expect(accessLabel(plain, "hub_theme.lamplit_cabinet")).toBe("members");
    expect(accessLabel(plain, "hub_theme.cathedral_glass")).toBe("pack");

    const owned = grantCustomization(plain, "ember2048_tile_skin.terracotta_hearth");
    expect(isUnlocked(owned, "ember2048_tile_skin.terracotta_hearth")).toBe(true);
    expect(isUnlocked(owned, "mirrorwick_vial_style.moonlit_filigree")).toBe(false);

    const member = { ...plain, isAllAccessMember: true };
    expect(isUnlocked(member, "ember2048_tile_skin.terracotta_hearth")).toBe(true);
    expect(isUnlocked(member, "hub_theme.cathedral_glass")).toBe(true);
    expect(isUnlockedEntry(member, future)).toBe(true);
    expect(isUnlockedEntry(plain, future)).toBe(false);
    expect(isUnlocked({ ...plain, perks: ["no-ads:mirrorwick"] }, "mirrorwick_vial_style.quiet_house")).toBe(true);
    expect(activeId(plain.active, "ember", "tile-skin")).toBe("ember2048_tile_skin.ember_default");
  });

  it("refuses a locked selection and accepts an owned one", () => {
    const locked = selectCustomization(emptyAccount(), "ember2048_tile_skin.terracotta_hearth");
    expect(locked.ok).toBe(false);
    const owned = selectCustomization(grantCustomization(emptyAccount(), "ember2048_tile_skin.terracotta_hearth"), "ember2048_tile_skin.terracotta_hearth");
    expect(owned.ok).toBe(true);
    expect(owned.account.active.ember2048_tile_skin).toBe("ember2048_tile_skin.terracotta_hearth");
  });
});

describe("account coins and achievements", () => {
  const at = "2026-12-17T12:00:00.000Z";

  it("earns, spends, and leaves the balance alone when the purse is short", () => {
    const empty = emptyAccount();
    const failed = spend(empty, 5, "rewind:ember", at);
    expect(failed.ok).toBe(false);
    expect(failed.account.coins).toBe(0);
    expect(failed.account.ledger).toEqual([]);
    const paid = earn(empty, 60, "daily:ember", at);
    const spent = spend(paid, 60, "rewind:ember", at);
    expect(spent.ok).toBe(true);
    expect(spent.account.coins).toBe(0);
    expect(spent.account.ledger[0]?.reason).toBe("rewind:ember");
    const via = spendFor(paid, "rewind", "ember", at);
    expect(via.ok).toBe(true);
    expect(via.cost).toBe(60);
    expect(costFor("ember", "rewind")).toBe(60);
    expect(spendFor(empty, "rewind", "ember", at).ok).toBe(false);
  });

  it("caps the ledger", () => {
    let account = emptyAccount();
    for (let i = 0; i < 40; i++) account = earn(account, 1, `n${i}`, at);
    expect(account.coins).toBe(40);
    expect(account.ledger).toHaveLength(24);
    expect(account.ledger[0]?.reason).toBe("n39");
  });

  it("pays an achievement once when the metric is reached", () => {
    let account = applyEvent(emptyAccount(), { metric: "ember2048.daily_targets_reached_total", amount: 1 }, at);
    expect(progressOf(account, "e2_first_target").status).toBe("claimed");
    expect(account.coins).toBe(25);
    account = applyEvent(account, { metric: "ember2048.daily_targets_reached_total", amount: 1 }, at);
    expect(account.coins).toBe(25);
    account = applyEvent(account, { metric: "ember2048.endless_highest_tile", amount: 256 }, at);
    expect(progressOf(account, "e2_reach_512").status).toBe("locked");
    account = applyEvent(account, { metric: "ember2048.endless_highest_tile", amount: 512 }, at);
    expect(progressOf(account, "e2_reach_512").status).toBe("claimed");
    expect(account.coins).toBe(75);
    expect(ACHIEVEMENTS).toHaveLength(19);
    expect(visibleAchievements(account)).toHaveLength(19);
    expect(achievementById("hub_garden_tour")?.target).toBe(5);
    expect(achievementById("hub_garden_tour")?.description).toContain("Fyrn");
    expect(claim(account, "e2_first_target", at).ok).toBe(false);
  });
});

describe("hub light", () => {
  it("lights on one daily and fills the lantern on any two", () => {
    const one = evaluateHubLight({
      today: "2026-12-17",
      from: "2026-12-17",
      cleared: { "2026-12-17": ["ember"] },
      covered: new Set(),
    });
    expect(one.litToday).toBe(true);
    expect(one.fullToday).toBe(false);
    expect(one.current).toBe(1);
    const two = evaluateHubLight({
      today: "2026-12-17",
      from: "2026-12-17",
      cleared: { "2026-12-17": ["ember", "mirrorwick"] },
      covered: new Set(),
    });
    expect(two.fullToday).toBe(true);
    expect(two.current).toBe(1);
    expect(two.fullDates).toEqual(["2026-12-17"]);
  });

  it("keeps each game's streak independent and forgives one Mirrorwick miss a week", () => {
    const cleared = {
      "2026-12-14": ["ember"],
      "2026-12-15": ["mirrorwick"],
      "2026-12-16": ["ember"],
    };
    const snap = hubSnapshot({ today: "2026-12-16", cleared, covered: new Set(["2026-12-15"]) });
    expect(snap.streaks.ember.current).toBe(2);
    expect(snap.streaks.mirrorwick.current).toBe(1);
    expect(snap.light.current).toBe(3);
    const emberOnly = singleStreak({
      today: "2026-12-16",
      from: "2026-12-14",
      has: (date) => (cleared[date as keyof typeof cleared] ?? []).includes("ember"),
      forgive: () => false,
    });
    expect(emberOnly.current).toBe(1);
    const forgive = mirrorwickForgive();
    expect(forgive("2026-12-15")).toBe(true);
    expect(forgive("2026-12-16")).toBe(false);
  });

  it("does not break Hub Light on an open, unfinished today", () => {
    const light = evaluateHubLight({
      today: "2026-12-17",
      from: "2026-12-16",
      cleared: { "2026-12-16": ["ember"] },
      covered: new Set(),
    });
    expect(light.current).toBe(1);
    expect(light.litToday).toBe(false);
  });

  it("pays 10 Coins per daily and stops at 30 for the day", () => {
    const books = { hub: emptyHub(), account: emptyAccount() };
    const first = applyDailyClear(books, "2026-12-17", "ember", "t", new Set());
    expect(first.hub.coinDay).toEqual({ date: "2026-12-17", earned: 10 });
    expect(progressOf(first.account, "hub_first_light").status).toBe("claimed");
    expect(progressOf(first.account, "e2_first_target").status).toBe("claimed");
    const again = applyDailyClear(first, "2026-12-17", "ember", "t", new Set());
    expect(again.hub.coinDay?.earned).toBe(10);
    const second = applyDailyClear(first, "2026-12-17", "mirrorwick", "t", new Set());
    expect(second.hub.cleared["2026-12-17"]).toEqual(["ember", "mirrorwick"]);
    expect(progressOf(second.account, "hub_full_lantern").status).toBe("claimed");
    expect(second.hub.coinDay?.earned).toBe(20);
    const third = applyDailyClear(second, "2026-12-17", "starpeaks", "t", new Set());
    const fourth = applyDailyClear(third, "2026-12-17", "almanac", "t", new Set());
    expect(fourth.hub.coinDay?.earned).toBe(30);
  });
});

describe("save migration", () => {
  it("lifts a version 1 save into the hub account", () => {
    const storage = memoryStorage();
    const v1: SaveV1 = {
      version: 1,
      settings: { ...DEFAULT_SETTINGS, theme: "dusk-almanac" },
      howToSeen: true,
      dailies: {},
      progress: {},
      results: {},
      opens: [],
      notedClose: null,
    };
    storage.setItem(SAVE_KEY, JSON.stringify(v1));
    const save = loadSave(storage);
    expect(save.version).toBe(3);
    expect(save.settings.theme).toBe("dusk-almanac");
    expect(save.howToSeen).toBe(true);
    expect(save.account.coins).toBe(0);
    expect(save.account.isAllAccessMember).toBe(false);
    expect(save.account.active.hub_theme).toBe("hub_theme.dusk_almanac");
    expect(save.hub.cleared).toEqual({});
    writeSave(storage, save);
    expect(loadSave(storage).account.active.ember2048_tile_skin).toBe("ember2048_tile_skin.ember_default");
  });

  it("carries a version 2 coin balance forward", () => {
    const storage = memoryStorage();
    storage.setItem(SAVE_KEY, JSON.stringify({ version: 2, howToSeen: true, settings: { theme: "mistlit-garden" }, account: { credits: 42, active: { theme: "mistlit-garden" } } }));
    const save = loadSave(storage);
    expect(save.account.coins).toBe(42);
    expect(save.account.active.hub_theme).toBe("hub_theme.mistlit_garden");
  });

  it("starts a fresh save at version 3", () => {
    expect(emptySave().version).toBe(3);
    expect(AVENUE_NAME.ember).toBe("Ember 2048");
    expect(AVENUE_NAME.mirrorwick).toBe("Mirrorwick");
    expect(AVENUE_NAME.starpeaks).toBe("Starpeaks");
    expect(AVENUE_NAME.almanac).toBe("Almanac");
  });
});
