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
import { customizationName, achievementCopy, AVENUE_NAME } from "../src/ui/names";
import { memoryStorage } from "../src/game/store";
import { ACHIEVEMENTS } from "../src/hub/account";
import { CATALOG } from "../src/hub/catalog";

const future: Customization = {
  id: "future-skin",
  kind: "tile-skin",
  gameId: "ember",
  nameKey: "skin.future",
  priceUsd: 2.49,
  assetRef: "skin:future",
  default: false,
  gate: "purchase",
  annualIncluded: false,
};

describe("customization catalog", () => {
  it("keeps the four themes and resolves their names", () => {
    expect(themes().map((item) => item.id)).toEqual(["mistlit-garden", "lamplit-cabinet", "dusk-almanac", "cathedral-glass"]);
    for (const item of CATALOG) {
      const name = customizationName(item.nameKey);
      expect(name).not.toBe(item.nameKey);
      expect(name.length).toBeGreaterThan(0);
    }
  });

  it("unlocks defaults, owned items, the whole catalog for All-Access, and Cathedral Glass for annual", () => {
    const plain = emptyAccount();
    expect(isUnlocked(plain, "mistlit-garden")).toBe(true);
    expect(isUnlocked(plain, "ember-glow")).toBe(true);
    expect(isUnlocked(plain, "ember-hearth")).toBe(false);
    expect(isUnlocked(plain, "cathedral-glass")).toBe(false);
    expect(accessLabel(plain, "lamplit-cabinet")).toBe("members");
    expect(accessLabel(plain, "cathedral-glass")).toBe("pack");

    const owned = grantCustomization(plain, "ember-hearth");
    expect(isUnlocked(owned, "ember-hearth")).toBe(true);
    expect(isUnlocked(owned, "mw-ink")).toBe(false);

    const member = { ...plain, isAllAccessMember: true };
    expect(isUnlocked(member, "ember-hearth")).toBe(true);
    expect(isUnlocked(member, "sp-gilded")).toBe(true);
    expect(isUnlockedEntry(member, future)).toBe(true);
    expect(isUnlockedEntry(plain, future)).toBe(false);

    const annual = { ...plain, annual: true };
    expect(isUnlocked(annual, "cathedral-glass")).toBe(true);
    expect(isUnlocked(annual, "ember-hearth")).toBe(false);
    expect(activeId(plain.active, "ember", "tile-skin")).toBe("ember-glow");
  });

  it("refuses a locked selection and accepts an owned one", () => {
    const locked = selectCustomization(emptyAccount(), "ember-hearth");
    expect(locked.ok).toBe(false);
    const owned = selectCustomization(grantCustomization(emptyAccount(), "ember-hearth"), "ember-hearth");
    expect(owned.ok).toBe(true);
    expect(owned.account.active["ember:tile-skin"]).toBe("ember-hearth");
  });
});

describe("account credits and achievements", () => {
  const at = "2026-12-17T12:00:00.000Z";

  it("earns, spends, and leaves the balance alone when the purse is short", () => {
    const empty = emptyAccount();
    const failed = spend(empty, 5, "rewind:ember", at);
    expect(failed.ok).toBe(false);
    expect(failed.account.credits).toBe(0);
    expect(failed.account.ledger).toEqual([]);
    const paid = earn(empty, 30, "daily:ember", at);
    const spent = spend(paid, 25, "rewind:ember", at);
    expect(spent.ok).toBe(true);
    expect(spent.account.credits).toBe(5);
    expect(spent.account.ledger[0]?.reason).toBe("rewind:ember");
    const via = spendFor(paid, "rewind", "ember", at);
    expect(via.ok).toBe(true);
    expect(via.cost).toBe(costFor("ember", "rewind"));
    expect(spendFor(empty, "rewind", "ember", at).ok).toBe(false);
  });

  it("caps the ledger", () => {
    let account = emptyAccount();
    for (let i = 0; i < 40; i++) account = earn(account, 1, `n${i}`, at);
    expect(account.credits).toBe(40);
    expect(account.ledger).toHaveLength(24);
    expect(account.ledger[0]?.reason).toBe("n39");
  });

  it("unlocks from events and pays a claim once", () => {
    let account = applyEvent(emptyAccount(), { metric: "ember.merge", amount: 1 });
    expect(progressOf(account, "first-merge").status).toBe("unlocked");
    expect(progressOf(account, "ten-merges").status).toBe("locked");
    expect(visibleAchievements(account).some((item) => item.id === "lantern-2048")).toBe(false);
    account = applyEvent(account, { metric: "ember.tileReached", amount: 64 });
    expect(progressOf(account, "lantern-128").status).toBe("locked");
    account = applyEvent(account, { metric: "ember.tileReached", amount: 128 });
    expect(progressOf(account, "lantern-128").status).toBe("unlocked");
    expect(progressOf(account, "lantern-128").progress).toBe(128);
    account = applyEvent(account, { metric: "ember.tileReached", amount: 2048 });
    expect(progressOf(account, "lantern-2048").status).toBe("unlocked");
    expect(visibleAchievements(account).some((item) => item.id === "lantern-2048")).toBe(true);
    const claimed = claim(account, "first-merge", at);
    expect(claimed.ok).toBe(true);
    expect(claimed.account.credits).toBe(5);
    expect(claim(claimed.account, "first-merge", at).ok).toBe(false);
    expect(claim(claimed.account, "first-merge", at).account.credits).toBe(5);
    for (const def of ACHIEVEMENTS) {
      expect(achievementCopy(def.nameKey).name.length).toBeGreaterThan(0);
    }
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
    expect(snap.streaks.ember.current).toBe(1);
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

  it("pays daily credits once and posts hub events", () => {
    const books = { hub: emptyHub(), account: emptyAccount() };
    const first = applyDailyClear(books, "2026-12-17", "ember", "t", new Set());
    expect(first.account.credits).toBe(8);
    expect(progressOf(first.account, "first-light").status).toBe("unlocked");
    const again = applyDailyClear(first, "2026-12-17", "ember", "t", new Set());
    expect(again.account.credits).toBe(8);
    const second = applyDailyClear(first, "2026-12-17", "mirrorwick", "t", new Set());
    expect(second.hub.cleared["2026-12-17"]).toEqual(["ember", "mirrorwick"]);
    expect(progressOf(second.account, "full-lantern").status).toBe("unlocked");
    expect(second.account.credits).toBe(16);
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
    expect(save.version).toBe(2);
    expect(save.settings.theme).toBe("dusk-almanac");
    expect(save.howToSeen).toBe(true);
    expect(save.account.credits).toBe(0);
    expect(save.account.isAllAccessMember).toBe(false);
    expect(save.account.active.theme).toBe("dusk-almanac");
    expect(save.hub.cleared).toEqual({});
    writeSave(storage, save);
    expect(loadSave(storage).account.active["ember:tile-skin"]).toBe("ember-glow");
  });

  it("starts a fresh save at version 2", () => {
    expect(emptySave().version).toBe(2);
    expect(AVENUE_NAME.ember).toBe("Ember 2048");
    expect(AVENUE_NAME.mirrorwick).toBe("Mirrorwick");
    expect(AVENUE_NAME.starpeaks).toBe("Starpeaks");
    expect(AVENUE_NAME.almanac).toBe("Almanac");
  });
});
