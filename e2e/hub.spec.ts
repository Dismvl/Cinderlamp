import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const roots = ["/opt/cursor/artifacts/hub-previews", "/cursor/stores/self/hub-previews"];

async function shot(page: Page, name: string): Promise<void> {
  await page.evaluate(() => {
    const active = document.activeElement;
    if (active instanceof HTMLElement) active.blur();
  });
  for (const root of roots) {
    mkdirSync(root, { recursive: true });
    await page.screenshot({ path: `${root}/${name}.png` });
  }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("cinderlamp.v1", JSON.stringify({ version: 1, howToSeen: true, settings: { theme: "mistlit-garden" } }));
  });
});

test("hub home, plans, achievements, and customization", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-screen='home']")).toBeVisible();
  await expect(page.locator("[data-avenue='mirrorwick']")).toBeVisible();
  await expect(page.getByRole("button", { name: /Ember 2048/ })).toBeVisible();
  await expect(page.locator("[data-avenue='starpeaks']")).toContainText("Play");
  await expect(page.locator("[data-avenue='almanac']")).toContainText("Play");
  await expect(page.locator(".date-line")).not.toContainText("#");
  await expect(page.locator(".hero img").first()).toBeVisible();
  await expect(page.getByText("Hub Light")).toBeVisible();
  await expect(page.getByText("Full Lantern")).toBeVisible();
  await expect(page.locator(".kicker-row")).toContainText("0 of 2");
  await shot(page, "hub-390");

  await page.getByRole("button", { name: "Plans" }).click();
  const paywall = page.locator("[data-screen='paywall']");
  await expect(paywall).toBeVisible();
  for (const price of ["$4.99", "$39.99", "$24.99", "7-day", "$3.99", "$2.99"]) {
    await expect(paywall).toContainText(price);
  }
  await expect(page.getByRole("button", { name: /\$39\.99\/year/ })).toHaveAttribute("aria-pressed", "true");
  await expect(paywall).toContainText("First charge");
  await expect(paywall).toContainText("Ad-free play across every game");
  await expect(paywall).toContainText("Every Wardrobe theme, including Cathedral Glass");
  await expect(page.getByRole("button", { name: /\$39\.99\/year/ })).toContainText("Selected");
  await expect(paywall).toContainText("Keep playing free");
  await expect(paywall).not.toContainText("aren't for sale yet");
  await expect(paywall).not.toContainText("Annual is selected");
  await expect(page.locator("[data-screen='paywall']")).not.toContainText("Daily Trio");
  await expect(page.locator("[data-screen='paywall']")).not.toContainText("34.99");
  const actions = page.locator(".pay-actions .play-btn");
  const primary = await actions.nth(0).boundingBox();
  const dismiss = await actions.nth(1).boundingBox();
  expect(primary && dismiss && Math.abs(primary.height - dismiss.height) < 2).toBeTruthy();
  for (const root of roots) {
    mkdirSync(root, { recursive: true });
    await page.screenshot({ path: `${root}/paywall-390.png`, fullPage: true });
  }
  await page.getByRole("button", { name: "Keep playing free" }).click();
  await expect(page.locator("[data-screen='home']")).toBeVisible();

  await page.getByRole("button", { name: "Profile" }).click();
  await expect(page.locator("[data-screen='achievements']")).toBeVisible();
  await expect(page.getByRole("heading", { name: "First light" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "The 2048 lantern" })).toHaveCount(0);
  await shot(page, "achievements-390");
  await page.getByRole("button", { name: "Back", exact: true }).click();

  await page.locator("[data-card='wardrobe']").click();
  await expect(page.locator("[data-screen='customize']")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Wardrobe" })).toBeVisible();
  await expect(page.getByText("Mistlit Garden")).toBeVisible();
  await expect(page.getByText("Terracotta Hearth")).toHaveCount(0);
  await expect(page.getByText("More styles are on the way").first()).toBeVisible();
  await expect(page.locator("[data-item='hub_theme.cathedral_glass']")).toContainText("$2.99");
  await shot(page, "customize-390");
  for (const root of roots) {
    mkdirSync(root, { recursive: true });
    await page.screenshot({ path: `${root}/wardrobe-full-390.png`, fullPage: true });
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.locator("[data-screen='home']")).toBeVisible();
  await shot(page, "hub-1440");
  await expect(page.locator(".bottom-nav")).toBeHidden();
  await expect(page.locator(".header-nav")).toBeVisible();
});
