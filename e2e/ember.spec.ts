import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { puzzleDateFrom } from "../src/core/time";
import { gridOf, moveEmber, runFromGrid, startEmber, type Dir } from "../src/games/ember/engine";

const roots = ["/opt/cursor/artifacts/hub-previews", "/cursor/stores/self/hub-previews"];
const KEY: Record<Dir, string> = { left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", down: "ArrowDown" };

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

async function swipe(page: Page, dir: Dir): Promise<void> {
  const board = page.locator(".ember-board");
  const box = await board.boundingBox();
  if (!box) throw new Error("missing board");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const end = { left: [x - 90, y], right: [x + 90, y], up: [x, y - 90], down: [x, y + 90] }[dir];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(end[0]!, end[1]!, { steps: 8 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("cinderlamp.v1", JSON.stringify({ version: 1, howToSeen: true, settings: { theme: "mistlit-garden" } }));
  });
});

test("daily ember responds to keys and swipes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: /Ember 2048/ }).click();
  await expect(page.locator("[data-screen='ember']")).toBeVisible();
  const seed = Number(await page.locator("[data-seed]").getAttribute("data-seed"));
  let run = startEmber({ mode: "daily", seed, target: 128 });
  await expect(page.locator("[data-grid]")).toHaveAttribute("data-grid", gridOf(run).flat().join(","));
  const touch = await page.locator(".ember-board").evaluate((el) => getComputedStyle(el).touchAction);
  expect(touch).toBe("none");
  await shot(page, "ember-daily-390");

  const dirs: Dir[] = ["left", "right", "up", "down"];
  const first = dirs.find((dir) => moveEmber(run, dir) !== run);
  if (!first) throw new Error("opening board has no move");
  run = moveEmber(run, first);
  await page.keyboard.press(KEY[first]);
  await expect(page.locator("[data-grid]")).toHaveAttribute("data-grid", gridOf(run).flat().join(","));

  const second = dirs.find((dir) => moveEmber(run, dir) !== run);
  if (!second) throw new Error("no second move");
  run = moveEmber(run, second);
  await swipe(page, second);
  await expect(page.locator("[data-grid]")).toHaveAttribute("data-grid", gridOf(run).flat().join(","));

  for (let i = 0; i < 6; i++) {
    const dir = dirs.find((item) => moveEmber(run, item) !== run);
    if (!dir) break;
    run = moveEmber(run, dir);
    await page.keyboard.press(KEY[dir]);
  }
  await expect(page.locator("[data-grid]")).toHaveAttribute("data-grid", gridOf(run).flat().join(","));
  await shot(page, "ember-mid-390");
  await page.setViewportSize({ width: 1440, height: 900 });
  await shot(page, "ember-mid-1440");
});

test("ember results show the score, the best, and a pure run", async ({ page }) => {
  const date = puzzleDateFrom(new Date());
  const stuck = [
    [2, 4, 2, 4],
    [4, 2, 4, 2],
    [2, 4, 2, 4],
    [4, 2, 4, 128],
  ];
  const run = runFromGrid(stuck, {
    mode: "daily",
    date,
    seed: 1,
    target: 128,
    score: 860,
    maxTile: 128,
    pure: true,
    won: true,
    credited: true,
    over: true,
  });
  await page.addInitScript((saved) => {
    localStorage.setItem("cinderlamp.v1", saved);
  }, JSON.stringify({
    version: 2,
    howToSeen: true,
    settings: { theme: "mistlit-garden" },
    hub: { cleared: { [date]: ["ember"] }, ember: { best: 860, pureClears: 1, daily: run, endless: null } },
  }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: /Ember 2048/ }).click();
  await expect(page.locator("[data-screen='ember-result']")).toBeVisible();
  await expect(page.locator(".ember-result-score")).toHaveText("860");
  await expect(page.locator(".pure-badge")).toHaveText("Pure Run");
  await expect(page.locator(".share-card")).toBeVisible();
  await shot(page, "ember-results-390");
  await page.setViewportSize({ width: 1440, height: 900 });
  await shot(page, "ember-results-1440");
});
