import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const roots = ["/opt/cursor/artifacts/hub-previews", "/cursor/stores/self/hub-previews"];

async function waitForCardArt(page: Page): Promise<void> {
  await page.waitForFunction(async () => {
    const photos = [...document.querySelectorAll("img.avenue-photo")] as HTMLImageElement[];
    if (photos.length < 5) return false;
    await Promise.all(photos.map((img) => img.decode().catch(() => undefined)));
    return photos.every((img) => img.complete && img.naturalWidth > 0 && img.classList.contains("in"));
  });
  await page.waitForTimeout(200);
}

function cardSharpness(file: string): number {
  return Number(execFileSync("python3", ["-c", `
import subprocess, sys
path = sys.argv[1]
probe = subprocess.check_output(["ffprobe","-v","error","-select_streams","v:0","-show_entries","stream=width,height","-of","csv=p=0", path], text=True)
w, h = [int(part) for part in probe.strip().split(",")]
crop_h = max(40, int(h * 0.32))
crop_y = int(h * 0.48)
raw = subprocess.check_output(["ffmpeg","-v","error","-i", path, "-vf", f"crop={w}:{crop_h}:0:{crop_y},format=gray", "-f","rawvideo","-pix_fmt","gray","-"])
acc = 0
n = 0
for y in range(1, crop_h - 1):
    row = y * w
    for x in range(1, w - 1):
        i = row + x
        lap = 4 * raw[i] - raw[i - 1] - raw[i + 1] - raw[i - w] - raw[i + w]
        acc += lap * lap
        n += 1
print(f"{acc / n:.2f}")
`, file], { encoding: "utf8" }).trim());
}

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
  await expect(page.locator("[data-avenue='blockgame']")).toContainText("Fyrn");
  await expect(page.locator("[data-avenue='blockgame']")).toContainText("Kindle rows and columns.");
  await expect(page.locator(".date-line")).not.toContainText("#");
  await expect(page.locator(".hero img").first()).toBeVisible();
  await expect(page.getByText("Today's lantern")).toBeVisible();
  await expect(page.locator(".week-letter").first()).toHaveText("M");
  await expect(page.locator(".kicker-row")).toContainText("0 of 2");
  await waitForCardArt(page);
  await shot(page, "hub-390");
  expect(cardSharpness("/opt/cursor/artifacts/hub-previews/hub-390.png")).toBeGreaterThan(80);

  await page.getByRole("button", { name: "Settings" }).click();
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
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.locator("[data-screen='home']")).toBeVisible();

  await page.getByRole("button", { name: "Profile" }).click();
  await expect(page.locator("[data-screen='achievements']")).toBeVisible();
  await expect(page.getByRole("heading", { name: "First light" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "The 2048 lantern" })).toHaveCount(0);
  await shot(page, "achievements-390");
  await page.getByRole("button", { name: "Back", exact: true }).click();

  await page.getByRole("button", { name: "Wardrobe" }).click();
  await expect(page.locator("[data-screen='customize']")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Wardrobe" })).toBeVisible();
  await expect(page.getByText("Mistlit Garden")).toBeVisible();
  await expect(page.getByText("Terracotta Hearth")).toHaveCount(0);
  await expect(page.getByText("Paper Lantern Row")).toBeVisible();
  await expect(page.getByText("Willow Lanterns")).toBeVisible();
  await expect(page.getByText("Kindled Coal Bed")).toBeVisible();
  await expect(page.locator("[data-item='hub_theme.cathedral_glass']")).toContainText("$2.99");
  await shot(page, "customize-390");
  await page.getByText("Kindled Coal Bed").scrollIntoViewIfNeeded();
  for (const root of roots) {
    mkdirSync(root, { recursive: true });
    await page.screenshot({ path: `${root}/wardrobe-full-390.png`, fullPage: true });
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.locator("[data-screen='home']")).toBeVisible();
  await waitForCardArt(page);
  await shot(page, "hub-1440");
  expect(cardSharpness("/opt/cursor/artifacts/hub-previews/hub-1440.png")).toBeGreaterThan(80);
  await expect(page.locator(".bottom-nav")).toBeHidden();
  await expect(page.locator(".header-nav")).toBeVisible();
});

test("hub hero and card art stay painted offline", async ({ page, context }) => {
  await page.goto("/");
  await expect(page.locator("[data-screen='home']")).toBeVisible();
  await page.waitForFunction(() => navigator.serviceWorker?.controller != null);
  await waitForCardArt(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("[data-screen='home']")).toBeVisible();
  const hero = await page.locator(".hero img:visible").first().evaluate((img) => (img as HTMLImageElement).naturalWidth);
  expect(hero).toBeGreaterThan(0);
  const cards = await page.locator("img.avenue-photo").evaluateAll((imgs) => imgs.map((img) => (img as HTMLImageElement).naturalWidth));
  expect(cards.length).toBe(5);
  expect(cards.every((width) => width > 0)).toBe(true);
  const fyrn = await page.locator("[data-avenue='blockgame'] img.avenue-photo").evaluate((img) => (img as HTMLImageElement).naturalWidth);
  expect(fyrn).toBeGreaterThan(0);
});
