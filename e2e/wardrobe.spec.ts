import { expect, test } from "@playwright/test";

test("wardrobe shows all five signature themes", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("cinderlamp.v1", JSON.stringify({
      version: 3,
      howToSeen: true,
      settings: { theme: "mistlit-garden", reducedMotion: "off", sound: false, haptics: false },
    }));
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Wardrobe" }).first().click();
  await expect(page.locator("[data-screen='customize']")).toBeVisible();
  for (const name of ["Willow Lanterns", "Snowberry Night", "Paper Lantern Row", "Fern Ink", "Kindled Coal Bed"]) {
    await expect(page.getByText(name, { exact: true })).toBeVisible();
  }
  await expect(page.locator("[data-item='ember2048_tile_skin.paper_lantern_row']")).toBeVisible();
});
