import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { puzzleDateFrom } from "../src/core/time";
import { newDaily, newEndless } from "../src/games/blockgame/engine";

const roots = ["/opt/cursor/artifacts/hub-previews", "/cursor/stores/self/artifacts/hub-previews", "/cursor/stores/self/hub-previews"];

async function shot(page: Page, name: string): Promise<void> {
  for (const root of roots) {
    mkdirSync(root, { recursive: true });
    await page.screenshot({ path: `${root}/${name}.png` });
  }
}

function paintFrom(board: number[]): number[] {
  const paint = Array.from({ length: 64 }, () => -1);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (((board[r]! >> c) & 1) === 1) paint[r * 8 + c] = (r + c) % 4;
    }
  }
  return paint;
}

function dailySave(date: string, patch: Record<string, unknown>): string {
  const game = newDaily(date);
  const snap = game.snapshot();
  const board = (patch.board as number[] | undefined) ?? snap.board;
  return JSON.stringify({
    version: 3,
    howToSeen: true,
    settings: { theme: "mistlit-garden", reducedMotion: "off", sound: false, haptics: false },
    account: { coins: 120 },
    hub: {
      blockgame: {
        daily: {
          ...snap,
          date,
          runSeed: null,
          attempt: 1,
          targetReached: false,
          scoreAtTarget: null,
          placementsAtTarget: null,
          credited: false,
          practice: false,
          keepGlowing: false,
          spendIds: [],
          paint: paintFrom(board),
          ...patch,
          board,
        },
      },
    },
  });
}

function endlessSave(patch: Record<string, unknown>): string {
  const game = newEndless("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa");
  const snap = game.snapshot();
  const board = (patch.board as number[] | undefined) ?? snap.board;
  return JSON.stringify({
    version: 3,
    howToSeen: true,
    settings: { theme: "mistlit-garden", reducedMotion: "off", sound: false, haptics: false },
    account: { coins: 200 },
    hub: {
      blockgame: {
        endlessBestScore: 2196,
        endless: {
          ...snap,
          date: null,
          runSeed: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
          attempt: 1,
          targetReached: false,
          scoreAtTarget: null,
          placementsAtTarget: null,
          credited: false,
          practice: false,
          keepGlowing: false,
          spendIds: [],
          paint: paintFrom(board),
          ...patch,
          board,
        },
      },
    },
  });
}

async function openDaily(page: Page): Promise<void> {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const skip = page.getByRole("button", { name: "Skip" });
  if (await skip.isVisible()) await skip.click();
  await page.locator("[data-avenue='blockgame']").click();
  await expect(page.locator("[data-screen='blockgame']")).toBeVisible();
}

test("Fyrn hub card and daily play stills", async ({ page }) => {
  const today = puzzleDateFrom(new Date());
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    localStorage.setItem("cinderlamp.v1", JSON.stringify({ version: 3, howToSeen: true, settings: { theme: "mistlit-garden" } }));
  });
  await page.goto("/");
  await expect(page.locator("[data-avenue='blockgame']")).toContainText("Fyrn");
  await page.locator("[data-avenue='blockgame']").evaluate((node) => node.scrollIntoView({ block: "center" }));
  await shot(page, "hub-with-fyrn-card-390");

  await page.addInitScript((saved) => localStorage.setItem("cinderlamp.v1", saved), dailySave(today, {
    board: [0x07, 0x07, 0x00, 0x38, 0x38, 0x00, 0x00, 0x00],
    dew: [3, 12, 40, 55],
    tray: [0, 4, 8],
    score: 135,
  }));
  await openDaily(page);
  await expect(page.locator(".fyrn-wordmark")).toBeVisible();
  await expect(page.locator("[data-combo]")).toContainText("Combo ×1.0");
  await shot(page, "fyrn-daily-play-390");
});

test("Fyrn line clear, kindled banner, and results stills", async ({ page }) => {
  const today = puzzleDateFrom(new Date());
  await page.addInitScript((saved) => localStorage.setItem("cinderlamp.v1", saved), dailySave(today, {
    board: [0x7f, 0, 0, 0, 0, 0, 0, 0],
    dew: [10, 20, 40, 50],
    tray: [0, 1, 2],
    score: 120,
  }));
  await openDaily(page);
  await page.locator(".bg-slot").first().click();
  await page.locator(".bg-cell").nth(7).click();
  await expect(page.locator(".bg-clear-label")).toBeVisible();
  await shot(page, "fyrn-line-clear-390");

  await page.addInitScript((saved) => localStorage.setItem("cinderlamp.v1", saved), dailySave(today, {
    board: [0, 0, 0, 0, 0, 0, 0, 0],
    tray: [0, 1, 2],
    score: 199,
  }));
  await openDaily(page);
  await page.locator(".bg-slot").first().click();
  await page.locator(".bg-cell").first().click();
  await expect(page.locator("[data-banner='kindled']")).toBeVisible();
  await shot(page, "fyrn-kindled-banner-390");

  const full = [0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff];
  await page.addInitScript((saved) => localStorage.setItem("cinderlamp.v1", saved), dailySave(today, {
    board: full,
    tray: [4, 5, 6],
    score: 642,
    targetReached: true,
    maxCombo: 2,
    linesTotal: 17,
    blooms: 10,
  }));
  await openDaily(page);
  await expect(page.locator("[data-results='yes']")).toBeVisible();
  await expect(page.getByText("Blazing starts at 660")).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, "fyrn-daily-results-390");

  await page.addInitScript((saved) => localStorage.setItem("cinderlamp.v1", saved), endlessSave({
    board: full,
    tray: [4, 5, 6],
    score: 2196,
    maxCombo: 5,
    linesTotal: 50,
    continuesUsed: 0,
  }));
  await openDaily(page);
  await page.getByRole("button", { name: "Endless" }).click();
  await expect(page.locator("[data-results='yes']")).toBeVisible();
  await expect(page.getByRole("button", { name: "Rekindle · 75 Coins" })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, "fyrn-endless-results-390");
});
