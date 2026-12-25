import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { puzzleDateFrom } from "../src/core/time";
import { newDaily, targetValue } from "../src/games/ember/engine";
import { settleFade } from "./settle";

const roots = ["/opt/cursor/artifacts/hub-previews", "/cursor/stores/self/artifacts/hub-previews", "/cursor/stores/self/hub-previews"];

async function shot(page: Page, name: string): Promise<void> {
  for (const root of roots) {
    mkdirSync(root, { recursive: true });
    await page.screenshot({ path: `${root}/${name}.png` });
  }
}

test("round 8 stills", async ({ page }) => {
  const today = puzzleDateFrom(new Date());
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript((day) => {
    const shift = (date: string, days: number) => {
      const [y, m, d] = date.split("-").map(Number);
      const dt = new Date(Date.UTC(y!, m! - 1, d! + days));
      return dt.toISOString().slice(0, 10);
    };
    localStorage.setItem("cinderlamp.v1", JSON.stringify({
      version: 3,
      howToSeen: true,
      settings: { theme: "mistlit-garden", reducedMotion: "off", sound: false, haptics: false },
      hub: {
        cleared: {
          [shift(day, -4)]: ["ember", "starpeaks"],
          [shift(day, -3)]: ["ember", "starpeaks"],
          [day]: ["ember", "starpeaks"],
        },
      },
    }));
  }, today);
  await page.goto("/");
  await expect(page.locator("[data-screen='home']")).toBeVisible();
  await page.waitForTimeout(300);
  await shot(page, "hub-flame-light-390");
  await expect(page.getByRole("button", { name: "Share Full Lantern" })).toBeVisible();
  await shot(page, "hub-full-lantern-share-390");
  await shot(page, "hub-week-row-390");
  await expect(page.locator("[data-day='covered']")).toBeVisible();
  await expect(page.locator("[data-day='missed']")).toBeVisible();
  await page.addInitScript((day) => {
    const shift = (date: string, days: number) => {
      const [y, m, d] = date.split("-").map(Number);
      const dt = new Date(Date.UTC(y!, m! - 1, d! + days));
      return dt.toISOString().slice(0, 10);
    };
    localStorage.setItem("cinderlamp.v1", JSON.stringify({
      version: 3,
      howToSeen: true,
      settings: { theme: "mistlit-garden", reducedMotion: "off", sound: false, haptics: false },
      hub: {
        cleared: {
          [shift(day, -4)]: ["ember"],
          [shift(day, -3)]: ["ember"],
          [shift(day, -2)]: ["ember"],
          [day]: ["ember"],
        },
      },
    }));
  }, today);
  await page.goto("/");
  await expect(page.locator("[data-ember-rest='yes']")).toBeVisible();
  await shot(page, "ember-rests-390");

  const date = today;
  const game = newDaily(date);
  const tile = Math.log2(targetValue(date));
  await page.addInitScript((saved) => localStorage.setItem("cinderlamp.v1", saved), JSON.stringify({
    version: 3,
    howToSeen: true,
    settings: { theme: "mistlit-garden", reducedMotion: "on" },
    hub: { ember: { best: 0, pureClears: 1, endless: null, daily: {
      ...game,
      board: [tile, tile - 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      mode: "daily", date, runSeed: null, target: targetValue(date), par: 20, attempt: 1,
      won: true, over: true, pure: true, credited: true, clearMoves: 12, clearUndos: 0, seals: 2,
      afterglow: false, afterglowMax: targetValue(date), moves: 12,
    } } },
  }));
  await page.goto("/");
  await page.getByRole("button", { name: /Ember 2048/ }).click();
  await expect(page.locator("[data-screen='ember-result']")).toBeVisible();
  await settleFade(page, ".result-enter");
  await page.waitForTimeout(500);
  await shot(page, "ember-pure-count-390");
  await page.waitForTimeout(1000);
  await shot(page, "ember-pure-run-390");

  await page.addInitScript((saved) => localStorage.setItem("cinderlamp.v1", saved), JSON.stringify({
    version: 3,
    howToSeen: true,
    settings: { theme: "mistlit-garden" },
    hub: { ember: { best: 0, pureClears: 0, endless: null, daily: {
      ...game,
      board: [7, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      mode: "daily", date, runSeed: null, target: targetValue(date), par: 20, attempt: 1,
      won: false, over: false, pure: true, credited: false, clearMoves: null, clearUndos: 0, seals: 0,
      afterglow: false, afterglowMax: 256, moves: 4,
    } } },
  }));
  await page.goto("/");
  await page.getByRole("button", { name: /Ember 2048/ }).click();
  await expect(page.locator("[data-rim='brass']").first()).toBeVisible();
  await shot(page, "ember-brass-rim-390");

  await page.addInitScript(() => {
    localStorage.setItem("cinderlamp.v1", JSON.stringify({ version: 3, howToSeen: true, settings: { theme: "mistlit-garden" }, account: { coins: 80 } }));
  });
  await page.goto("/");
  await page.locator("[data-avenue='almanac']").click();
  await expect(page.locator("[data-screen='almanac']")).toBeVisible();
  await page.getByRole("button", { name: "Hint · first letter" }).click();
  await shot(page, "almanac-hint-1-390");
  await page.getByRole("button", { name: "Hint · light the stones" }).click();
  const ad = page.getByRole("button", { name: "Watch an ad" });
  if (await ad.isVisible()) await ad.click();
  await expect(page.locator(".stone.lit").first()).toBeVisible();
  await shot(page, "almanac-hint-2-390");
  await expect(page.getByRole("button", { name: /Reveal/ })).toBeVisible();
  await shot(page, "almanac-hint-3-390");

  await page.goto("/");
  await page.locator("[data-avenue='starpeaks']").click();
  await expect(page.locator("[data-screen='starpeaks']")).toBeVisible();
  await settleFade(page, ".screen.sp-play");
  await shot(page, "starpeaks-daily-390");

  await page.goto("/");
  await page.locator("[data-avenue='mirrorwick']").click();
  await expect(page.locator("[data-screen='mirrorwick']")).toBeVisible();
  await shot(page, "mirrorwick-early-390");
});

test("blockgame mid-play still with the flag on", async ({ page }) => {
  test.skip(process.env.BLOCKGAME_STILL !== "1", "flag-on still is captured separately");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const skip = page.getByRole("button", { name: "Skip" });
  if (await skip.isVisible()) await skip.click();
  await page.locator("[data-avenue='blockgame']").click();
  await expect(page.locator("[data-screen='blockgame']")).toBeVisible();
  for (let placed = 0; placed < 3; placed++) {
    await page.locator(".bg-slot:not([disabled])").first().click();
    const before = await page.locator(".bg-cell.filled").count();
    let done = false;
    for (let i = 0; i < 64; i++) {
      await page.locator(".bg-cell").nth(i).click();
      await page.waitForTimeout(40);
      if (await page.locator(".bg-cell.filled").count() > before) { done = true; break; }
    }
    expect(done).toBe(true);
  }
  await shot(page, "blockgame-mid-390");
});
