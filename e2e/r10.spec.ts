import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { puzzleDateFrom } from "../src/core/time";

const roots = ["/opt/cursor/artifacts/hub-previews", "/cursor/stores/self/artifacts/hub-previews", "/cursor/stores/self/hub-previews"];

async function shot(page: Page, name: string): Promise<void> {
  for (const root of roots) {
    mkdirSync(root, { recursive: true });
    await page.screenshot({ path: `${root}/${name}.png`, fullPage: true });
  }
}

test("R10 hub, replay, and results stills", async ({ page }) => {
  const today = puzzleDateFrom(new Date());
  await page.addInitScript(() => {
    localStorage.setItem("cinderlamp.v1", JSON.stringify({
      version: 3,
      howToSeen: true,
      settings: { theme: "mistlit-garden", reducedMotion: "on", sound: false, haptics: false },
    }));
  });
  await page.clock.install({ time: new Date(`${today}T08:15:00`) });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator("[data-screen='home']")).toBeVisible();
  await expect(page.locator(".greeting")).toHaveText("Good morning");
  await expect(page.locator("[data-mood='morning']")).toBeVisible();
  await shot(page, "r10-hub-morning-390");

  await page.clock.setFixedTime(new Date(`${today}T20:15:00`));
  await page.reload();
  await expect(page.locator(".greeting")).toHaveText("Good evening");
  await expect(page.locator("[data-lantern='today']")).toBeVisible();
  await expect(page.locator("[data-weekly='yes']")).toContainText("Light 5 days");
  await expect(page.locator("[data-avenue='blockgame']")).toBeVisible();
  await expect(page.locator("[data-status='Play']").first()).toBeVisible();
  await shot(page, "r10-hub-evening-390");
  await clip(page, "[data-lantern='today']", "r10-todays-lantern-390");
  await page.locator("[data-avenue='blockgame']").scrollIntoViewIfNeeded();
  await clip(page, "[data-avenue='blockgame']", "r10-fyrn-wide-390");
  await page.locator("[data-weekly='yes']").scrollIntoViewIfNeeded();
  await clip(page, "[data-weekly='yes']", "r10-weekly-goal-390");

  await page.setViewportSize({ width: 1440, height: 900 });
  await shot(page, "r10-hub-evening-1440");
  await page.setViewportSize({ width: 390, height: 844 });

  await page.locator("[data-card='story']").click();
  await expect(page.locator("[data-level-map='yes']")).toBeVisible();
  await shot(page, "r10-story-map-390");
  await page.getByRole("button", { name: "Back", exact: true }).click();

  await page.locator("[data-card='sprint']").click();
  await expect(page.locator("[data-screen='sprint']")).toBeVisible();
  await shot(page, "r10-theme-sprint-390");
  await page.getByRole("button", { name: "Back", exact: true }).click();

  await page.getByRole("button", { name: "Ledger" }).click();
  await expect(page.locator("[data-screen='stats']")).toContainText("Fyrn");
  await expect(page.getByRole("heading", { name: "Ledger" })).toBeVisible();
  await shot(page, "r10-ledger-390");
  await page.getByRole("button", { name: "Back", exact: true }).click();

  await page.getByRole("button", { name: "Wardrobe" }).click();
  await expect(page.getByText("Paper Lantern Row")).toBeVisible();
  await page.getByText("Kindled Coal Bed").scrollIntoViewIfNeeded();
  await clip(page, "[data-item='block_piece_style.kindled_coal_bed']", "r10-wardrobe-390");
});

async function clip(page: Page, selector: string, name: string): Promise<void> {
  for (const root of roots) {
    mkdirSync(root, { recursive: true });
    await page.locator(selector).screenshot({ path: `${root}/${name}.png` });
  }
}
