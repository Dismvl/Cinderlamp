import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { HUB_V1_EPOCH, puzzleDateFrom, puzzleNumber } from "../src/core/time";
import { settleFade } from "./settle";
import { moveFloor, newDaily, parMoves, targetValue } from "../src/games/ember/engine";

const roots = ["/opt/cursor/artifacts/hub-previews", "/cursor/stores/self/hub-previews"];
const bank = JSON.parse(readFileSync("src/games/almanac/bank.json", "utf8")) as {
  days: { clues: { answer: string }[] }[];
};

test.use({ video: "on", viewport: { width: 390, height: 844 } });

async function keep(page: Page, name: string): Promise<void> {
  const video = page.video();
  await page.close();
  const file = await video?.path();
  if (!file) throw new Error(`no video for ${name}`);
  const trimmed = `${file}.trim.webm`;
  const luma = Number(execFileSync("python3", ["scripts/trim-video.py", file, trimmed, "40"], { encoding: "utf8" }).trim());
  expect(luma, `${name} first-frame luma`).toBeLessThan(40);
  for (const root of roots) {
    mkdirSync(`${root}/videos`, { recursive: true });
    copyFileSync(trimmed, `${root}/videos/${name}.webm`);
  }
}

test("ember clear and the achievement toast", async ({ page }) => {
  const date = puzzleDateFrom(new Date());
  const game = newDaily(date);
  const run = {
    ...game,
    board: [Math.log2(targetValue(date)) - 1, Math.log2(targetValue(date)) - 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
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
  await page.addInitScript((saved) => {
    localStorage.setItem("cinderlamp.v1", saved);
  }, JSON.stringify({
    version: 3,
    howToSeen: true,
    settings: { theme: "mistlit-garden" },
    hub: { ember: { best: 0, pureClears: 0, daily: run, endless: null } },
  }));
  await page.goto("/");
  await expect(page.locator("[data-screen='home']")).toBeVisible();
  await page.getByRole("button", { name: /Ember 2048/ }).click();
  await expect(page.locator("[data-screen='ember']")).toBeVisible();
  await page.waitForTimeout(2200);
  const before = await page.locator("[data-moves]").getAttribute("data-moves");
  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(150);
  if (await page.locator("[data-moves]").getAttribute("data-moves") === before) await page.keyboard.press("ArrowLeft");
  const finish = page.getByRole("button", { name: "Finish" });
  await expect(finish).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Achievement: First Light, +25 Coins");
  await settleFade(page, ".result-enter");
  for (const root of roots) {
    mkdirSync(root, { recursive: true });
    await page.screenshot({ path: `${root}/ember-target-390.png` });
  }
  await finish.click();
  await expect(page.locator("[data-screen='ember-result']")).toBeVisible();
  await page.waitForTimeout(3200);
  await keep(page, "ember-clear");
});

test("mirrorwick clear", async ({ page }) => {
  const date = puzzleDateFrom(new Date());
  const board = [[1], [1], [2, 2]];
  const run = {
    mode: "daily",
    date,
    tutorial: 0,
    C: 2,
    par: 1,
    room: board,
    mirror: board,
    startRoom: board,
    startMirror: board,
    past: [],
    moves: 0,
    freeRewinds: 2,
    added: false,
    won: false,
    credited: false,
  };
  await page.addInitScript((saved) => {
    localStorage.setItem("cinderlamp.v1", saved);
  }, JSON.stringify({
    version: 2,
    howToSeen: true,
    settings: { theme: "mistlit-garden" },
    hub: { mirrorwick: { solved: 0, run } },
  }));
  await page.goto("/");
  await expect(page.locator("[data-screen='home']")).toBeVisible();
  await page.locator("[data-avenue='mirrorwick']").click();
  await expect(page.locator("[data-screen='mirrorwick']")).toBeVisible();
  await page.waitForTimeout(2200);
  await page.getByRole("button", { name: "The room vial 1" }).click();
  await page.getByRole("button", { name: "The room vial 2" }).click();
  await expect(page.getByText("Both sides are sorted.")).toBeVisible();
  await page.waitForTimeout(3200);
  await keep(page, "mirrorwick-clear");
});

test("starpeaks clear", async ({ page }) => {
  const solved = JSON.parse(execFileSync("npx", ["vite-node", "scripts/last-clear.ts"], { encoding: "utf8" })) as {
    card: number;
    hub: unknown;
    account: unknown;
  };
  await page.addInitScript((saved) => {
    localStorage.setItem("cinderlamp.v1", saved);
  }, JSON.stringify({
    version: 3,
    howToSeen: true,
    settings: { theme: "mistlit-garden" },
    hub: solved.hub,
    account: solved.account,
  }));
  await page.goto("/");
  await expect(page.locator("[data-screen='home']")).toBeVisible();
  await page.locator("[data-avenue='starpeaks']").click();
  await expect(page.locator("[data-screen='starpeaks']")).toBeVisible();
  await page.waitForTimeout(2200);
  await page.locator(`[data-card='${solved.card}']`).click();
  await expect(page.locator("[data-result='win']")).toBeVisible();
  await page.waitForTimeout(3200);
  await keep(page, "starpeaks-clear");
});

test("almanac clear", async ({ page }) => {
  const date = puzzleDateFrom(new Date());
  const day = bank.days[(puzzleNumber(date, HUB_V1_EPOCH) - 1) % bank.days.length]!;
  await page.addInitScript(() => {
    localStorage.setItem("cinderlamp.v1", JSON.stringify({ version: 1, howToSeen: true, settings: { theme: "mistlit-garden" } }));
  });
  await page.goto("/");
  await expect(page.locator("[data-screen='home']")).toBeVisible();
  await page.locator("[data-avenue='almanac']").click();
  await expect(page.locator("[data-screen='almanac']")).toBeVisible();
  await expect(page.getByText("Tap stones to spell the answer.")).toBeVisible();
  for (let index = 0; index < 5; index++) {
    if (index === 4) await page.waitForTimeout(2200);
    const answer = day.clues[index]!.answer;
    await page.keyboard.type(answer, { delay: 20 });
    await expect(page.locator(`[data-blank='${answer.length - 1}']`)).toHaveText(answer[answer.length - 1]!);
    await page.keyboard.press("Enter");
    const next = page.getByRole("button", { name: index === 4 ? "See the page" : "Next" });
    await expect(next).toBeEnabled({ timeout: 5_000 });
    await next.click();
  }
  await expect(page.locator("[data-screen='almanac-result']")).toBeVisible();
  await page.waitForTimeout(3200);
  await keep(page, "almanac-clear");
});

test("ember clear with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const date = puzzleDateFrom(new Date());
  const game = newDaily(date);
  const run = {
    ...game,
    board: [Math.log2(targetValue(date)) - 1, Math.log2(targetValue(date)) - 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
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
  await page.addInitScript((saved) => {
    localStorage.setItem("cinderlamp.v1", saved);
  }, JSON.stringify({
    version: 3,
    howToSeen: true,
    settings: { theme: "mistlit-garden", reducedMotion: "on" },
    hub: { ember: { best: 0, pureClears: 0, daily: run, endless: null } },
  }));
  await page.goto("/");
  await expect(page.locator("[data-screen='home']")).toBeVisible();
  await page.getByRole("button", { name: /Ember 2048/ }).click();
  await expect(page.locator("[data-screen='ember']")).toBeVisible();
  await page.waitForTimeout(2200);
  const before = await page.locator("[data-moves]").getAttribute("data-moves");
  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(150);
  if (await page.locator("[data-moves]").getAttribute("data-moves") === before) await page.keyboard.press("ArrowLeft");
  const finish = page.getByRole("button", { name: "Finish" });
  await expect(finish).toBeVisible();
  await page.waitForTimeout(1000);
  await finish.click();
  await expect(page.locator("[data-screen='ember-result']")).toBeVisible();
  await page.waitForTimeout(3200);
  await keep(page, "ember-clear-reduced");
});

test("mirrorwick clear with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const date = puzzleDateFrom(new Date());
  const board = [[1], [1], [2, 2]];
  const run = {
    mode: "daily",
    date,
    tutorial: 0,
    C: 2,
    par: 1,
    room: board,
    mirror: board,
    startRoom: board,
    startMirror: board,
    past: [],
    moves: 0,
    freeRewinds: 2,
    added: false,
    won: false,
    credited: false,
  };
  await page.addInitScript((saved) => {
    localStorage.setItem("cinderlamp.v1", saved);
  }, JSON.stringify({
    version: 2,
    howToSeen: true,
    settings: { theme: "mistlit-garden", reducedMotion: "on" },
    hub: { mirrorwick: { solved: 0, run } },
  }));
  await page.goto("/");
  await expect(page.locator("[data-screen='home']")).toBeVisible();
  await page.locator("[data-avenue='mirrorwick']").click();
  await expect(page.locator("[data-screen='mirrorwick']")).toBeVisible();
  await page.waitForTimeout(2200);
  await page.getByRole("button", { name: "The room vial 1" }).click();
  await page.getByRole("button", { name: "The room vial 2" }).click();
  await expect(page.getByText("Both sides are sorted.")).toBeVisible();
  await page.waitForTimeout(3200);
  await keep(page, "mirrorwick-clear-reduced");
});

test("starpeaks clear with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const solved = JSON.parse(execFileSync("npx", ["vite-node", "scripts/last-clear.ts"], { encoding: "utf8" })) as {
    card: number;
    hub: unknown;
    account: unknown;
  };
  await page.addInitScript((saved) => {
    localStorage.setItem("cinderlamp.v1", saved);
  }, JSON.stringify({
    version: 3,
    howToSeen: true,
    settings: { theme: "mistlit-garden", reducedMotion: "on" },
    hub: solved.hub,
    account: solved.account,
  }));
  await page.goto("/");
  await expect(page.locator("[data-screen='home']")).toBeVisible();
  await page.locator("[data-avenue='starpeaks']").click();
  await expect(page.locator("[data-screen='starpeaks']")).toBeVisible();
  await page.waitForTimeout(2200);
  await page.locator(`[data-card='${solved.card}']`).click();
  await expect(page.locator("[data-result='win']")).toBeVisible();
  await page.waitForTimeout(3200);
  await keep(page, "starpeaks-clear-reduced");
});

test("almanac clear with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const date = puzzleDateFrom(new Date());
  const day = bank.days[(puzzleNumber(date, HUB_V1_EPOCH) - 1) % bank.days.length]!;
  await page.addInitScript(() => {
    localStorage.setItem("cinderlamp.v1", JSON.stringify({ version: 1, howToSeen: true, settings: { theme: "mistlit-garden", reducedMotion: "on" } }));
  });
  await page.goto("/");
  await expect(page.locator("[data-screen='home']")).toBeVisible();
  await page.locator("[data-avenue='almanac']").click();
  await expect(page.locator("[data-screen='almanac']")).toBeVisible();
  await expect(page.getByText("Tap stones to spell the answer.")).toBeVisible();
  for (let index = 0; index < 5; index++) {
    if (index === 4) await page.waitForTimeout(2200);
    const answer = day.clues[index]!.answer;
    await page.keyboard.type(answer, { delay: 20 });
    await expect(page.locator(`[data-blank='${answer.length - 1}']`)).toHaveText(answer[answer.length - 1]!);
    await page.keyboard.press("Enter");
    const next = page.getByRole("button", { name: index === 4 ? "See the page" : "Next" });
    await expect(next).toBeEnabled({ timeout: 8_000 });
    await next.click();
  }
  await expect(page.locator("[data-screen='almanac-result']")).toBeVisible();
  await page.waitForTimeout(3200);
  await keep(page, "almanac-clear-reduced");
});

test("starpeaks cold load", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    localStorage.setItem("cinderlamp.v1", JSON.stringify({ version: 1, howToSeen: true, settings: { theme: "mistlit-garden", reducedMotion: "off" } }));
  });
  await page.goto("/");
  await expect(page.locator("[data-screen='home']")).toBeVisible();
  await expect(page.getByRole("button", { name: "Skip" })).toHaveCount(0);
  const ground = await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  expect(ground).toBe("rgb(18, 32, 42)");
  await page.waitForTimeout(1200);
  await page.locator("[data-avenue='starpeaks']").click();
  await expect(page.locator("[data-screen='starpeaks'] .sp-board-wrap")).toBeVisible();
  await page.waitForTimeout(1200);
  await keep(page, "starpeaks-cold-load");
});
