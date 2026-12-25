import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { puzzleDateFrom } from "../src/core/time";
import { settleFade } from "./settle";
import { canMove, moveFloor, moveGame, newDaily, parMoves, targetValue, valuesOf, type Dir } from "../src/games/ember/engine";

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
  const date = puzzleDateFrom(new Date());
  let game = newDaily(date);
  await expect(page.locator("[data-grid]")).toHaveAttribute("data-grid", valuesOf(game.board).join(","));
  await expect(page.locator("[data-date]")).toHaveAttribute("data-date", date);
  const touch = await page.locator(".ember-board").evaluate((el) => getComputedStyle(el).touchAction);
  expect(touch).toBe("none");
  await shot(page, "ember-daily-390");

  const dirs: Dir[] = ["left", "right", "up", "down"];
  const first = dirs.find((dir) => moveGame(game, dir).moved);
  if (!first) throw new Error("opening board has no move");
  game = moveGame(game, first).game;
  await page.keyboard.press(KEY[first]);
  await expect(page.locator("[data-grid]")).toHaveAttribute("data-grid", valuesOf(game.board).join(","));

  const second = dirs.find((dir) => moveGame(game, dir).moved);
  if (!second) throw new Error("no second move");
  game = moveGame(game, second).game;
  await swipe(page, second);
  await expect(page.locator("[data-grid]")).toHaveAttribute("data-grid", valuesOf(game.board).join(","));

  for (let i = 0; i < 6; i++) {
    const dir = dirs.find((item) => moveGame(game, item).moved);
    if (!dir) break;
    game = moveGame(game, dir).game;
    await page.keyboard.press(KEY[dir]);
  }
  await expect(page.locator("[data-grid]")).toHaveAttribute("data-grid", valuesOf(game.board).join(","));
  await shot(page, "ember-mid-390");
  await expectTiles(page);
  const motif = await page.locator(".tile-motif").first().boundingBox();
  expect(motif && Math.abs(motif.width - 12) <= 1 && Math.abs(motif.height - 12) <= 1).toBeTruthy();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expectTiles(page);
  const wide = await page.locator(".ember-tile").first().boundingBox();
  expect(wide && Math.abs(wide.width - 96) <= 1).toBeTruthy();
  const board = await page.locator(".ember-board").boundingBox();
  const stats = await page.locator(".ember-stats").boundingBox();
  expect(board && stats && Math.abs(board.width - stats.width) <= 1).toBeTruthy();
  await shot(page, "ember-mid-1440");
});

async function expectTiles(page: Page): Promise<void> {
  await page.waitForTimeout(180);
  const tiles = page.locator(".ember-tile");
  const count = await tiles.count();
  expect(count).toBeGreaterThan(0);
  for (let index = 0; index < count; index++) {
    const tile = tiles.nth(index);
    const col = await tile.getAttribute("data-col");
    const row = await tile.getAttribute("data-row");
    const well = page.locator(`.ember-well[data-col="${col}"][data-row="${row}"]`);
    const tileBox = await tile.boundingBox();
    const wellBox = await well.boundingBox();
    expect(tileBox && wellBox).toBeTruthy();
    expect(Math.abs(tileBox!.x - wellBox!.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(tileBox!.y - wellBox!.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(tileBox!.width - wellBox!.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(tileBox!.height - wellBox!.height)).toBeLessThanOrEqual(1);
  }
}

test("ember results show the moves, the par, and a pure clear", async ({ page }) => {
  const date = puzzleDateFrom(new Date());
  const game = newDaily(date);
  const run = {
    ...game,
    mode: "daily",
    date,
    runSeed: null,
    target: targetValue(date),
    par: parMoves(date),
    attempt: 1,
    won: true,
    over: true,
    pure: true,
    credited: true,
    clearMoves: moveFloor(date),
    clearUndos: 0,
    seals: 2,
    afterglow: false,
    afterglowMax: targetValue(date),
  };
  await page.addInitScript((saved) => {
    localStorage.setItem("cinderlamp.v1", saved);
  }, JSON.stringify({
    version: 3,
    howToSeen: true,
    settings: { theme: "mistlit-garden" },
    hub: { cleared: { [date]: ["ember"] }, ember: { best: 0, pureClears: 1, daily: run, endless: null } },
  }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: /Ember 2048/ }).click();
  await expect(page.locator("[data-screen='ember-result']")).toBeVisible();
  await settleFade(page, ".result-enter");
  await expect(page.locator(".ember-result-score")).toHaveText(String(moveFloor(date)));
  await expect(page.locator(".share-card")).toContainText(`${moveFloor(date)} moves`);
  await expect(page.locator(".pure-badge")).toHaveText("✦ Pure run");
  await expect(page.locator(".share-card")).toContainText("moves");
  await shot(page, "ember-results-390");
  await page.setViewportSize({ width: 1440, height: 900 });
  await shot(page, "ember-results-1440");
});

test("ember board shows the 32, 64 and 128 tiles", async ({ page }) => {
  const date = puzzleDateFrom(new Date());
  const game = newDaily(date);
  const run = {
    ...game,
    board: [5, 6, 7, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    mode: "daily",
    date,
    runSeed: null,
    target: targetValue(date),
    par: parMoves(date),
    attempt: 1,
    won: false,
    over: false,
    pure: true,
    credited: false,
    clearMoves: null,
    clearUndos: 0,
    seals: 0,
    afterglow: false,
    afterglowMax: 128,
    moves: 20,
  };
  await page.addInitScript((saved) => {
    localStorage.setItem("cinderlamp.v1", saved);
  }, JSON.stringify({
    version: 3,
    howToSeen: true,
    settings: { theme: "mistlit-garden" },
    hub: { ember: { best: 0, pureClears: 0, daily: run, endless: null } },
  }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: /Ember 2048/ }).click();
  await expect(page.locator("[data-screen='ember']")).toBeVisible();
  await expect(page.getByText("32", { exact: true })).toBeVisible();
  await expect(page.getByText("64", { exact: true })).toBeVisible();
  await expect(page.getByText("128", { exact: true })).toBeVisible();
  await shot(page, "ember-tiles-32-64-128");
  const well = await page.locator(".board-well").first().evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(well).toBe("rgb(18, 32, 42)");
});

test("a winning merge that also ends the board skips Target reached", async ({ page }) => {
  const date = puzzleDateFrom(new Date());
  const game = newDaily(date);
  const pair = Math.log2(targetValue(date)) - 1;
  const board = [3, 4, 5, 6, 5, 6, 3, 4, 4, 3, 6, 5, 6, 5, 4, 3];
  board[0] = pair;
  board[1] = pair;
  const moved = moveGame({ ...game, board: board.slice() }, "left");
  expect(canMove(moved.game.board)).toBe(false);
  const run = {
    ...game,
    board,
    mode: "daily",
    date,
    runSeed: null,
    target: targetValue(date),
    par: parMoves(date),
    attempt: 1,
    won: false,
    over: false,
    pure: true,
    credited: false,
    clearMoves: null,
    clearUndos: 0,
    seals: 0,
    afterglow: false,
    afterglowMax: 128,
    moves: moveFloor(date) - 1,
  };
  await page.addInitScript((saved) => localStorage.setItem("cinderlamp.v1", saved), JSON.stringify({
    version: 3,
    howToSeen: true,
    settings: { theme: "mistlit-garden" },
    hub: { ember: { best: 0, pureClears: 0, daily: run, endless: null } },
  }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: /Ember 2048/ }).click();
  await expect(page.locator("[data-screen='ember']")).toBeVisible();
  const before = await page.locator("[data-moves]").getAttribute("data-moves");
  const result = page.locator("[data-screen='ember-result']");
  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(200);
  if (!(await result.isVisible()) && (await page.locator("[data-moves]").getAttribute("data-moves")) === before) {
    await page.keyboard.press("ArrowLeft");
  }
  await expect(result).toBeVisible();
  await expect(page.getByRole("heading", { name: "Target reached" })).toHaveCount(0);
});

test("dusk almanac keeps the dark board well", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("cinderlamp.v1", JSON.stringify({ version: 1, howToSeen: true, settings: { theme: "dusk-almanac" } }));
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: /Ember 2048/ }).click();
  await expect(page.locator(".board-well").first()).toBeVisible();
  const well = await page.locator(".board-well").first().evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(well).toBe("rgb(18, 32, 42)");
  await page.locator(".icon-btn[aria-label='Back']").click();
  await page.locator("[data-avenue='starpeaks']").click();
  const peaks = await page.locator(".sp-board-wrap").evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(peaks).toBe("rgb(18, 32, 42)");
});
