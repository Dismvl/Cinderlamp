import { expect, test } from "@playwright/test";

const sizes = [
  { width: 390, height: 844 },
  { width: 360, height: 780 },
  { width: 1440, height: 900 },
] as const;

const games = [
  { avenue: "mirrorwick", tabs: "Mirrorwick mode" },
  { avenue: "starpeaks", tabs: "Starpeaks mode" },
  { avenue: "ember", tabs: "Ember mode" },
] as const;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("cinderlamp.v1", JSON.stringify({ version: 1, howToSeen: true, settings: { theme: "mistlit-garden" } }));
  });
});

for (const size of sizes) {
  test(`mode tabs sit under the header at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto("/");
    for (const game of games) {
      await page.locator(`[data-avenue='${game.avenue}']`).click();
      const tabs = page.getByRole("radiogroup", { name: game.tabs });
      await expect(tabs).toBeVisible();
      const box = await tabs.boundingBox();
      expect(box).toBeTruthy();
      expect(box!.y).toBeLessThanOrEqual(120);
      await page.getByRole("button", { name: "Back", exact: true }).click();
    }
    await page.locator("[data-avenue='almanac']").click();
    const theme = page.locator(".almanac-theme");
    await expect(theme).toBeVisible();
    const themeBox = await theme.boundingBox();
    expect(themeBox).toBeTruthy();
    expect(themeBox!.y).toBeLessThanOrEqual(120);
  });
}
