import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { addDays, puzzleDateFrom } from "../src/core/time";

const roots = ["/opt/cursor/artifacts/hub-previews", "/cursor/stores/self/artifacts/hub-previews", "/cursor/stores/self/hub-previews"];

test("All-Access can open a past daily from the archive", async ({ page }) => {
  const today = puzzleDateFrom(new Date());
  const yesterday = addDays(today, -1);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    localStorage.setItem("cinderlamp.v1", JSON.stringify({
      version: 3,
      howToSeen: true,
      settings: { theme: "mistlit-garden", reducedMotion: "on" },
      account: { isAllAccessMember: true, coins: 20 },
    }));
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Ledger" }).click();
  await expect(page.locator("[data-insights='yes']")).toContainText("Insights");
  for (const root of roots) {
    mkdirSync(root, { recursive: true });
    await page.screenshot({ path: `${root}/r10-ledger-insights-390.png` });
  }
  await page.getByRole("button", { name: "Past dailies" }).click();
  await expect(page.locator("[data-screen='archive']")).toBeVisible();
  await expect(page.locator("[data-screen='archive']")).toContainText("Replay a past daily");
  for (const root of roots) {
    mkdirSync(root, { recursive: true });
    await page.screenshot({ path: `${root}/r10-archive-390.png` });
  }
  await page.locator(`[data-archive-game='ember'][data-archive-date='${yesterday}']`).click();
  await expect(page.locator("[data-screen='ember']")).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("cinderlamp.v1") ?? "{}"));
  expect(saved.hub.ember.daily.date).toBe(yesterday);
  expect(saved.hub.ember.daily.practice).toBe(true);
  expect(saved.account.coins).toBe(20);
});
