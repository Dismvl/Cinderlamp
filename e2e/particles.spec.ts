import { expect, test, type Page } from "@playwright/test";
import { puzzleDateFrom } from "../src/core/time";
import { newDaily, targetValue } from "../src/games/ember/engine";

async function particleCount(page: Page): Promise<number> {
  return page.locator(".motes i, .particles i, .bg-motes i").evaluateAll((nodes) =>
    nodes.filter((node) => {
      const style = getComputedStyle(node);
      return style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0";
    }).length,
  );
}

test("ember pure run and results stay within 16 particles", async ({ page }) => {
  const date = puzzleDateFrom(new Date());
  const game = newDaily(date);
  const tile = Math.log2(targetValue(date));
  await page.addInitScript((saved) => localStorage.setItem("cinderlamp.v1", saved), JSON.stringify({
    version: 3,
    howToSeen: true,
    settings: { theme: "mistlit-garden", reducedMotion: "off" },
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
  expect(await particleCount(page)).toBeLessThanOrEqual(16);
  await page.waitForTimeout(400);
  expect(await particleCount(page)).toBeLessThanOrEqual(16);
});
