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
  const coal = await page.locator(".bg-board .bg-coal").first().evaluate((node) => {
    const el = node as HTMLElement;
    const style = getComputedStyle(el);
    const glow = getComputedStyle(el, "::before");
    const crack = el.querySelector(".bg-crack path");
    const glyph = el.querySelector(".bg-glyph");
    const shape = glyph?.querySelector("circle, path, rect");
    return {
      radius: style.borderRadius,
      shadow: style.boxShadow,
      glow: glow.backgroundImage,
      pattern: style.backgroundImage,
      crackStroke: crack?.getAttribute("stroke"),
      crackWidth: crack?.getAttribute("stroke-width"),
      crackOpacity: crack?.getAttribute("opacity"),
      glyphW: glyph ? getComputedStyle(glyph).width : "",
      glyphH: glyph ? getComputedStyle(glyph).height : "",
      stroke: shape ? getComputedStyle(shape).stroke : "",
      strokeWidth: shape ? getComputedStyle(shape).strokeWidth : "",
      fill: shape ? getComputedStyle(shape).fill : "",
      tone: style.backgroundColor,
    };
  });
  expect(coal.radius).toBe("9px");
  expect(coal.shadow).toContain("rgb(36, 29, 24)");
  expect(coal.shadow).toContain("rgba(18, 12, 8, 0.55)");
  expect(coal.shadow).toContain("rgba(255, 245, 220, 0.22)");
  expect(coal.glow).toContain("42% 38%");
  expect(coal.glow).toContain("rgba(255, 245, 220, 0.28)");
  expect(coal.pattern).toContain("rgba(23, 17, 31, 0.16)");
  expect(coal.crackStroke).toBe("#3B281E");
  expect(coal.crackWidth).toBe("1.5");
  expect(coal.crackOpacity).toBe("0.38");
  expect(coal.glyphW).toBe("18px");
  expect(coal.glyphH).toBe("18px");
  expect(coal.stroke).toBe("rgb(23, 17, 31)");
  expect(coal.strokeWidth).toBe("2.25px");
  expect(coal.fill).toBe("none");
  expect(["rgb(214, 105, 117)", "rgb(92, 128, 210)", "rgb(249, 220, 88)", "rgb(148, 226, 225)"]).toContain(coal.tone);
  await page.locator(".bg-board").screenshot({ path: "/opt/cursor/artifacts/hub-previews/r10-fyrn-coal-390.png" });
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
  await expect(page.getByText("Blazing starts at 1200")).toBeVisible();
  await expect(page.locator("canvas[data-share-size='1080x1350']")).toHaveAttribute("data-share-ready", "yes");
  const leaked = await page.evaluate(() => {
    const nodes = [...document.querySelectorAll("[data-share-card], .share-card, .fyrn-share, canvas[data-share-size]")];
    return nodes.filter((node) => {
      const box = node.getBoundingClientRect();
      const style = getComputedStyle(node);
      const shown = style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity) > 0;
      const inView = box.width > 1 && box.height > 1 && box.bottom > 0 && box.top < window.innerHeight && box.right > 0 && box.left < window.innerWidth;
      return shown && inView;
    }).map((node) => (node.textContent ?? "").trim());
  });
  expect(leaked).toEqual([]);
  for (const selector of ["[data-share-card='text']", "[data-share-card='fyrn']"]) {
    const box = await page.locator(selector).boundingBox();
    expect(box === null || box.x + box.width < 0 || box.y + box.height < 0).toBe(true);
  }
  const baselines = await page.locator(".bg-flames li > span:not(.help)").evaluateAll((nodes) => nodes.map((node) => Math.round(node.getBoundingClientRect().bottom)));
  expect(new Set(baselines).size).toBe(1);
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

test("Fyrn share cards capture each daily stage at full size", async ({ page }) => {
  const today = puzzleDateFrom(new Date());
  const full = [0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff];
  const stages = [
    { name: "kindled", score: 320 },
    { name: "glowing", score: 642 },
    { name: "blazing", score: 720 },
  ] as const;
  for (const stage of stages) {
    await page.addInitScript((saved) => localStorage.setItem("cinderlamp.v1", saved), dailySave(today, {
      board: full,
      dew: [9, 18, 27, 36],
      tray: [4, 5, 6],
      score: stage.score,
      targetReached: true,
      maxCombo: 2,
      linesTotal: 17,
      blooms: 10,
    }));
    await openDaily(page);
    await expect(page.locator("[data-results='yes']")).toBeVisible();
    await expect(page.locator("canvas[data-share-size='1080x1350']")).toHaveAttribute("data-share-ready", "yes");
    for (const size of ["1080x1350", "1080x1080"] as const) {
      const data = await page.locator(`canvas[data-share-size='${size}']`).evaluate((node) => (node as HTMLCanvasElement).toDataURL("image/png"));
      const raw = Buffer.from(data.split(",")[1] ?? "", "base64");
      expect(raw.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))).toBe(true);
      const width = raw.readUInt32BE(16);
      const height = raw.readUInt32BE(20);
      const [wantW, wantH] = size.split("x").map(Number);
      expect(width).toBe(wantW);
      expect(height).toBe(wantH);
      for (const root of [...roots, "/opt/cursor/artifacts"]) {
        mkdirSync(root, { recursive: true });
        const { writeFileSync } = await import("node:fs");
        writeFileSync(`${root}/fyrn-share-card-${stage.name}-${size}.png`, raw);
      }
    }
  }
});
