import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { HUB_V1_EPOCH, puzzleDateFrom, puzzleNumber } from "../src/core/time";
import { moveFloor, newDaily, parMoves, targetValue } from "../src/games/ember/engine";

const bank = JSON.parse(readFileSync("src/games/almanac/bank.json", "utf8")) as {
  days: { clues: { answer: string }[] }[];
};

async function toastClearsButtons(page: Page): Promise<void> {
  const toast = page.getByRole("status");
  await expect(toast).toBeVisible();
  for (const width of [390, 360, 1440]) {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 844 });
    await page.waitForTimeout(220);
    const toastBox = await toast.boundingBox();
    expect(toastBox).toBeTruthy();
    const buttons = await page.locator("button:visible").evaluateAll((nodes) => nodes.map((node) => {
      const box = node.getBoundingClientRect();
      return { label: (node.textContent ?? "").replace(/\s+/g, " "), x: box.x, y: box.y, width: box.width, height: box.height };
    }));
    for (const box of buttons) {
      if (box.width < 2 || box.height < 2) continue;
      const overlaps = toastBox!.x < box.x + box.width
        && toastBox!.x + toastBox!.width > box.x
        && toastBox!.y < box.y + box.height
        && toastBox!.y + toastBox!.height > box.y;
      expect(overlaps, `${box.label} toast=${JSON.stringify(toastBox)} button=${JSON.stringify(box)}`).toBe(false);
    }
    const headlines = page.locator("[data-headline]:visible");
    const heads = await headlines.count();
    for (let index = 0; index < heads; index++) {
      const box = await headlines.nth(index).boundingBox();
      if (!box || box.width < 2 || box.height < 2) continue;
      const overlaps = toastBox!.x < box.x + box.width
        && toastBox!.x + toastBox!.width > box.x
        && toastBox!.y < box.y + box.height
        && toastBox!.y + toastBox!.height > box.y;
      const label = (await headlines.nth(index).innerText()).replace(/\s+/g, " ");
      expect(overlaps, `${label} toast=${JSON.stringify(toastBox)} headline=${JSON.stringify(box)}`).toBe(false);
    }
    if (width === 390 || width === 1440) {
      const clues = page.locator(".learn li:visible");
      const lines = await clues.count();
      for (let index = 0; index < lines; index++) {
        const box = await clues.nth(index).boundingBox();
        if (!box || box.width < 2 || box.height < 2) continue;
        const overlaps = toastBox!.x < box.x + box.width
          && toastBox!.x + toastBox!.width > box.x
          && toastBox!.y < box.y + box.height
          && toastBox!.y + toastBox!.height > box.y;
        const label = (await clues.nth(index).innerText()).replace(/\s+/g, " ");
        expect(overlaps, `${label} toast=${JSON.stringify(toastBox)} clue=${JSON.stringify(box)}`).toBe(false);
      }
    }
  }
}

test("ember results toast clears the buttons", async ({ page }) => {
  const date = puzzleDateFrom(new Date());
  const game = newDaily(date);
  const tile = Math.log2(targetValue(date)) - 1;
  await page.addInitScript((saved) => localStorage.setItem("cinderlamp.v1", saved), JSON.stringify({
    version: 3,
    howToSeen: true,
    settings: { theme: "mistlit-garden" },
    hub: {
      ember: {
        best: 0,
        pureClears: 0,
        endless: null,
        daily: {
          ...game,
          board: [tile, tile, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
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
        },
      },
    },
  }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: /Ember 2048/ }).click();
  await expect(page.locator("[data-screen='ember']")).toBeVisible();
  const before = await page.locator("[data-moves]").getAttribute("data-moves");
  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(150);
  if (await page.locator("[data-moves]").getAttribute("data-moves") === before) await page.keyboard.press("ArrowLeft");
  await page.getByRole("button", { name: "Finish" }).click();
  await expect(page.locator("[data-screen='ember-result']")).toBeVisible();
  await toastClearsButtons(page);
});

test("ember target sheet toast clears Keep glowing under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const date = puzzleDateFrom(new Date());
  const game = newDaily(date);
  const tile = Math.log2(targetValue(date)) - 1;
  await page.addInitScript((saved) => localStorage.setItem("cinderlamp.v1", saved), JSON.stringify({
    version: 3,
    howToSeen: true,
    settings: { theme: "mistlit-garden", reducedMotion: "on" },
    hub: {
      ember: {
        best: 0, pureClears: 0, endless: null,
        daily: {
          ...game,
          board: [tile, tile, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          mode: "daily", date, runSeed: null,
          target: targetValue(date), par: parMoves(date), attempt: 1,
          won: false, over: false, pure: true, credited: false,
          clearMoves: null, clearUndos: 0, seals: 0, afterglow: false, afterglowMax: 128,
          moves: moveFloor(date) - 1,
        },
      },
    },
  }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: /Ember 2048/ }).click();
  await expect(page.locator("[data-screen='ember']")).toBeVisible();
  const before = await page.locator("[data-moves]").getAttribute("data-moves");
  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(150);
  if (await page.locator("[data-moves]").getAttribute("data-moves") === before) await page.keyboard.press("ArrowLeft");
  const glowing = page.getByRole("button", { name: "Keep glowing" });
  await expect(glowing).toBeVisible();
  await expect(page.getByRole("status")).toBeVisible();
  await page.waitForTimeout(150);
  const toastBox = await page.getByRole("status").boundingBox();
  const box = await glowing.boundingBox();
  expect(toastBox && box).toBeTruthy();
  const overlaps = toastBox!.x < box!.x + box!.width && toastBox!.x + toastBox!.width > box!.x
    && toastBox!.y < box!.y + box!.height && toastBox!.y + toastBox!.height > box!.y;
  expect(overlaps).toBe(false);
  const headline = page.getByRole("heading", { name: "Target reached" });
  const head = await headline.boundingBox();
  expect(head).toBeTruthy();
  const coversHeadline = toastBox!.x < head!.x + head!.width && toastBox!.x + toastBox!.width > head!.x
    && toastBox!.y < head!.y + head!.height && toastBox!.y + toastBox!.height > head!.y;
  expect(coversHeadline).toBe(false);
});

test("mirrorwick results toast clears the buttons", async ({ page }) => {
  const date = puzzleDateFrom(new Date());
  const board = [[1], [1], [2, 2]];
  await page.addInitScript((saved) => localStorage.setItem("cinderlamp.v1", saved), JSON.stringify({
    version: 2,
    howToSeen: true,
    settings: { theme: "mistlit-garden" },
    hub: {
      mirrorwick: {
        solved: 0,
        run: {
          mode: "daily", date, tutorial: 0, C: 2, par: 1,
          room: board, mirror: board, startRoom: board, startMirror: board,
          past: [], moves: 0, freeRewinds: 2, added: false, won: false, credited: false,
        },
      },
    },
  }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.locator("[data-avenue='mirrorwick']").click();
  await page.getByRole("button", { name: "The room vial 1" }).click();
  await page.getByRole("button", { name: "The room vial 2" }).click();
  await expect(page.getByText("Both sides are sorted.")).toBeVisible();
  await expect(page.locator("[data-results='yes']")).toBeVisible();
  await toastClearsButtons(page);
});

test("starpeaks results toast clears the buttons", async ({ page }) => {
  const solved = JSON.parse(execFileSync("npx", ["vite-node", "scripts/last-clear.ts"], { encoding: "utf8" })) as {
    card: number;
    hub: unknown;
    account: unknown;
  };
  await page.addInitScript((saved) => localStorage.setItem("cinderlamp.v1", saved), JSON.stringify({
    version: 3,
    howToSeen: true,
    settings: { theme: "mistlit-garden" },
    hub: solved.hub,
    account: solved.account,
  }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.locator("[data-avenue='starpeaks']").click();
  await page.locator(`[data-card='${solved.card}']`).click();
  await expect(page.locator("[data-result='win']")).toBeVisible();
  await toastClearsButtons(page);
});

test("almanac results toast clears the buttons", async ({ page }) => {
  const date = puzzleDateFrom(new Date());
  const day = bank.days[(puzzleNumber(date, HUB_V1_EPOCH) - 1) % bank.days.length]!;
  await page.addInitScript(() => {
    localStorage.setItem("cinderlamp.v1", JSON.stringify({ version: 1, howToSeen: true, settings: { theme: "mistlit-garden" } }));
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.locator("[data-avenue='almanac']").click();
  const screen = page.locator("[data-screen='almanac']");
  await expect(screen).toBeVisible();
  await expect(screen).toContainText("Tap stones to spell the answer.");
  for (let index = 0; index < 5; index++) {
    const answer = day.clues[index]!.answer;
    await page.keyboard.type(answer, { delay: 15 });
    await page.keyboard.press("Enter");
    const next = page.getByRole("button", { name: index === 4 ? "See the page" : "Next" });
    await expect(next).toBeEnabled({ timeout: 8_000 });
    await next.click();
  }
  await expect(page.locator("[data-screen='almanac-result']")).toBeVisible();
  await toastClearsButtons(page);
});
