import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { puzzleDateFrom } from "../src/core/time";
import { newDaily as newFyrn } from "../src/games/blockgame/engine";
import { newDaily, parMoves, targetValue } from "../src/games/ember/engine";
import { settleFade } from "./settle";

const roots = ["/opt/cursor/artifacts/hub-previews", "/cursor/stores/self/artifacts/hub-previews", "/cursor/stores/self/hub-previews"];

async function shot(page: Page, name: string, fullPage = true): Promise<void> {
  for (const root of roots) {
    mkdirSync(root, { recursive: true });
    await page.screenshot({ path: `${root}/${name}.png`, fullPage });
  }
}

async function clip(page: Page, selector: string, name: string): Promise<void> {
  for (const root of roots) {
    mkdirSync(root, { recursive: true });
    await page.locator(selector).screenshot({ path: `${root}/${name}.png` });
  }
}

function shift(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + days)).toISOString().slice(0, 10);
}

function lateBoard(target: number): number[] {
  const peak = Math.log2(target) - 1;
  return [
    peak, peak - 1, peak - 2, peak - 3,
    peak - 1, peak - 2, peak - 3, peak - 4,
    peak - 2, peak - 3, peak - 4, peak - 5,
    peak - 3, peak - 4, peak - 5, Math.max(1, peak - 6),
  ];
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
  await shot(page, "r10-hub-morning-viewport-390", false);

  await page.clock.setFixedTime(new Date(`${today}T20:15:00`));
  await page.reload();
  await expect(page.locator(".greeting")).toHaveText("Good evening");
  await expect(page.locator("[data-lantern='today']")).toBeVisible();
  await expect(page.locator(".lantern-dots")).toHaveCount(0);
  await expect(page.locator("[data-pip='light']")).toContainText("Hub Light");
  await expect(page.locator("[data-pip='full']")).toContainText("Full Lantern");
  await expect(page.locator("[data-weekly='yes']")).toContainText("Light 5 days");
  await expect(page.locator("[data-card='glade']")).toHaveCount(0);
  await expect(page.getByText("Coming soon")).toHaveCount(0);
  await expect(page.locator("[data-avenue='blockgame']")).toBeVisible();
  const fyrnArt = page.locator("[data-avenue='blockgame'] img.avenue-photo");
  await expect(fyrnArt).toBeVisible();
  expect(await fyrnArt.evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator("[data-status='Play']").first()).toBeVisible();
  await shot(page, "r10-hub-evening-390");
  await shot(page, "r10-hub-evening-viewport-390", false);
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
  await expect(page.locator("[data-sprint-limit='yes']")).toContainText("1 free set today");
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

test("R10 cards, story progress, sprint used, loss, and five results", async ({ page }) => {
  const today = puzzleDateFrom(new Date());
  const yesterday = shift(today, -1);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(({ day, prior }) => {
    if (sessionStorage.getItem("r10-seeded") === "yes") return;
    sessionStorage.setItem("r10-seeded", "yes");
    localStorage.setItem("cinderlamp.v1", JSON.stringify({
      version: 3,
      howToSeen: true,
      settings: { theme: "mistlit-garden", reducedMotion: "on", sound: false, haptics: false },
      hub: {
        cleared: {
          [prior]: ["mirrorwick", "starpeaks", "ember", "almanac", "blockgame"],
          [day]: ["ember"],
        },
        mirrorwick: { solved: 1, storyCleared: 12, run: null },
        almanac: { taught: true, daily: null, sprint: null, sprintDay: day, sprintsToday: 1 },
      },
    }));
  }, { day: today, prior: yesterday });
  await page.goto("/");
  await expect(page.locator("[data-screen='home']")).toBeVisible();
  await page.locator("[data-avenue='mirrorwick']").click();
  await expect(page.locator("[data-screen='mirrorwick']")).toBeVisible();
  const vials = page.locator(".vial");
  await vials.nth(0).click();
  await vials.nth(1).click();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.locator("[data-avenue='mirrorwick']")).toContainText("Continue");
  await expect(page.locator("[data-avenue='ember']")).toContainText("Cleared");
  await expect(page.locator("[data-streak-badge]").first()).toBeVisible();
  await expect(page.locator("[data-card='story']")).toContainText("Level 13 next");
  await expect(page.locator("[data-card='sprint']")).toContainText("Used today");
  await shot(page, "r10-cards-cleared-continue-390");
  await page.setViewportSize({ width: 1440, height: 900 });
  await shot(page, "r10-cards-1440");
  await page.setViewportSize({ width: 390, height: 844 });

  await page.locator("[data-card='story']").click();
  await expect(page.locator("[data-level='13']")).toHaveAttribute("data-state", "current");
  await expect(page.locator("[data-story-progress='yes']")).toContainText("12 of 200");
  await shot(page, "r10-story-cleared-390");
  await page.getByRole("button", { name: "Back", exact: true }).click();

  await page.locator("[data-card='sprint']").click();
  await expect(page.locator("[data-sprint-limit='yes']")).toContainText("Used today. All-Access unlocks more");
  await shot(page, "r10-theme-sprint-used-390");
  await page.getByRole("button", { name: "Back", exact: true }).click();

  const ember = newDaily(today);
  const target = targetValue(today);
  await page.evaluate((saved) => localStorage.setItem("cinderlamp.v1", saved), JSON.stringify({
    version: 3,
    howToSeen: true,
    settings: { theme: "mistlit-garden", reducedMotion: "on" },
    hub: {
      ember: {
        best: 0,
        pureClears: 0,
        endless: null,
        daily: {
          ...ember,
          board: lateBoard(target),
          mode: "daily",
          date: today,
          runSeed: null,
          target,
          par: parMoves(today),
          attempt: 1,
          won: false,
          over: true,
          pure: true,
          credited: false,
          clearMoves: null,
          clearUndos: 0,
          seals: 0,
          afterglow: false,
          afterglowMax: target / 2,
          moves: 86,
        },
      },
    },
  }));
  await page.goto("/");
  await page.getByRole("button", { name: /Ember 2048/ }).click();
  await expect(page.locator("[data-loss='yes']")).toBeVisible();
  await expect(page.locator("[data-near-miss='yes']")).toContainText(`One merge from ${target}`);
  await expect(page.locator("[data-best-tile]")).toHaveCount(1);
  await shot(page, "r10-ember-loss-390");

  await page.evaluate((saved) => localStorage.setItem("cinderlamp.v1", saved), JSON.stringify({
    version: 3,
    howToSeen: true,
    settings: { theme: "mistlit-garden", reducedMotion: "on" },
    hub: { cleared: { [today]: ["ember"] }, ember: { best: 0, pureClears: 1, endless: null, daily: {
      ...ember,
      board: [Math.log2(target), Math.log2(target) - 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      mode: "daily", date: today, runSeed: null, target, par: parMoves(today), attempt: 1,
      won: true, over: true, pure: true, credited: true, clearMoves: 18, clearUndos: 0, seals: 2,
      afterglow: false, afterglowMax: target, moves: 18,
    } } },
  }));
  await page.goto("/");
  await page.getByRole("button", { name: /Ember 2048/ }).click();
  await expect(page.locator("[data-screen='ember-result']")).toBeVisible();
  await expect(page.locator("[data-results='yes']")).toBeVisible();
  await expect(page.locator(".segmented")).toHaveCount(0);
  await shot(page, "r10-results-ember-390");

  await page.goto("/");
  await page.locator("[data-avenue='mirrorwick']").click();
  await expect(page.locator("[data-screen='mirrorwick']")).toBeVisible();
  await page.waitForFunction(() => {
    const raw = JSON.parse(localStorage.getItem("cinderlamp.v1") ?? "{}");
    return Boolean(raw.hub?.mirrorwick?.run);
  });
  await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem("cinderlamp.v1") ?? "{}");
    raw.hub.mirrorwick.run.won = true;
    raw.hub.mirrorwick.run.moves = 9;
    localStorage.setItem("cinderlamp.v1", JSON.stringify(raw));
  });
  await page.reload();
  await page.locator("[data-avenue='mirrorwick']").click();
  await expect(page.getByText("Both sides are sorted.")).toBeVisible();
  await expect(page.locator(".segmented")).toHaveCount(0);
  await settleFade(page, ".results-shared");
  const painted = await page.locator(".results-shared").evaluate((node) => {
    const root = node as HTMLElement;
    const art = root.querySelector(".keepsake-art") as HTMLImageElement | null;
    return {
      opacity: getComputedStyle(root).opacity,
      headline: getComputedStyle(root.querySelector(".greeting")!).color,
      artOpacity: art ? getComputedStyle(art).opacity : "0",
    };
  });
  expect(painted.opacity).toBe("1");
  expect(painted.headline).toBe("rgb(238, 244, 239)");
  expect(painted.artOpacity).toBe("1");
  await shot(page, "r10-results-mirrorwick-390", false);

  await page.goto("/");
  await page.locator("[data-avenue='starpeaks']").click();
  await expect(page.locator("[data-screen='starpeaks']")).toBeVisible();
  await page.waitForFunction(() => {
    const raw = JSON.parse(localStorage.getItem("cinderlamp.v1") ?? "{}");
    return Boolean(raw.hub?.starpeaks?.daily);
  });
  await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem("cinderlamp.v1") ?? "{}");
    raw.hub.starpeaks.daily.won = true;
    raw.hub.starpeaks.daily.starsLeft = 4;
    raw.hub.starpeaks.daily.seals = 2;
    raw.hub.starpeaks.daily.maxStreak = 5;
    localStorage.setItem("cinderlamp.v1", JSON.stringify(raw));
  });
  await page.reload();
  await page.locator("[data-avenue='starpeaks']").click();
  await expect(page.getByRole("heading", { name: "Peak cleared" })).toBeVisible();
  await expect(page.locator(".segmented")).toHaveCount(0);
  await shot(page, "r10-results-starpeaks-390");

  await page.goto("/");
  await page.locator("[data-avenue='almanac']").click();
  await expect(page.locator("[data-screen='almanac']")).toBeVisible();
  await page.waitForFunction(() => {
    const raw = JSON.parse(localStorage.getItem("cinderlamp.v1") ?? "{}");
    return Boolean(raw.hub?.almanac?.daily);
  });
  await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem("cinderlamp.v1") ?? "{}");
    const run = raw.hub.almanac.daily;
    run.finished = true;
    run.solved = 5;
    run.seals = 3;
    run.credited = true;
    run.clues = run.clues.map((clue: { pip: string | null }) => ({ ...clue, pip: "clean", phase: "fact" }));
    localStorage.setItem("cinderlamp.v1", JSON.stringify(raw));
  });
  await page.reload();
  await page.locator("[data-avenue='almanac']").click();
  await expect(page.locator("[data-screen='almanac-result']")).toBeVisible();
  await expect(page.getByRole("heading", { name: "5 of 5 solved" })).toBeVisible();
  await shot(page, "r10-results-almanac-390");

  const fyrn = newFyrn(today).snapshot();
  const board = [0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff];
  const paint = Array.from({ length: 64 }, (_, index) => index % 4);
  await page.evaluate((saved) => localStorage.setItem("cinderlamp.v1", saved), JSON.stringify({
    version: 3,
    howToSeen: true,
    settings: { theme: "mistlit-garden", reducedMotion: "on" },
    hub: {
      cleared: { [today]: ["blockgame"] },
      blockgame: {
        daily: {
          ...fyrn,
          board,
          paint,
          date: today,
          runSeed: null,
          attempt: 1,
          score: 642,
          targetReached: true,
          scoreAtTarget: 200,
          placementsAtTarget: 8,
          credited: true,
          practice: false,
          keepGlowing: false,
          spendIds: [],
          maxCombo: 2,
          linesTotal: 17,
          blooms: 10,
          tray: [4, 5, 6],
        },
      },
    },
  }));
  await page.goto("/");
  await page.locator("[data-avenue='blockgame']").click();
  await expect(page.locator("[data-results='yes']")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Kindled" })).toBeVisible();
  await shot(page, "r10-results-fyrn-390");
});
