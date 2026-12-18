import { mkdirSync, readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { puzzleDateFrom } from "../src/core/time";

const pack = JSON.parse(readFileSync("src/games/starpeaks/content/daily.json", "utf8")) as {
  boards: { date: string; layout: string; stock: number[][]; solution: [string, number][] }[];
};

function packedDaily(date: string) {
  return pack.boards.find((board) => board.date === date);
}

const roots = ["/opt/cursor/artifacts/hub-previews", "/cursor/stores/self/hub-previews"];

async function expectCardsFit(page: Page): Promise<void> {
  await expect.poll(async () => page.evaluate(() => {
    const wrap = document.querySelector(".sp-board-wrap");
    const cards = [...document.querySelectorAll(".sp-card")];
    if (!wrap || cards.length === 0) return false;
    const box = wrap.getBoundingClientRect();
    let height = Infinity;
    for (const card of cards) {
      const rect = card.getBoundingClientRect();
      height = Math.min(height, rect.height);
      const slack = 2;
      if (rect.left < box.left - slack || rect.right > box.right + slack || rect.top < box.top - slack || rect.bottom > box.bottom + slack) return false;
    }
    return height >= 44;
  })).toBe(true);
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

test("a keyboard play removes a card", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: /Starpeaks/ }).click();
  const screen = page.locator("[data-screen='starpeaks']");
  await expect(screen).toHaveAttribute("data-removed", "");
  await page.locator("[data-card][data-playable='yes']").first().focus();
  await page.keyboard.press("Enter");
  await expect(screen).not.toHaveAttribute("data-removed", "");
});

test("the daily solution clears the constellation", async ({ page }) => {
  const date = puzzleDateFrom(new Date());
  const board = packedDaily(date);
  expect(board, date).toBeTruthy();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: /Starpeaks/ }).click();
  const screen = page.locator("[data-screen='starpeaks']");
  await expect(screen).toHaveAttribute("data-layout", board!.layout);
  await expect(screen).toHaveAttribute("data-top", String(board!.stock[0]![0]));
  const moves = board!.solution.slice(1);
  for (let i = 0; i < moves.length; i++) {
    const [kind, id] = moves[i]!;
    if (kind === "draw") await page.getByRole("button", { name: "Draw", exact: true }).click();
    else await page.locator(`[data-card='${id}']`).click();
    if (i === 5) {
      await expectCardsFit(page);
      await shot(page, "starpeaks-mid-390");
      await page.setViewportSize({ width: 360, height: 740 });
      await expectCardsFit(page);
      await shot(page, "starpeaks-mid-360");
      await page.setViewportSize({ width: 1440, height: 900 });
      await expect.poll(async () => Math.round((await page.locator(".sp-card").first().boundingBox())?.width ?? 0)).toBeGreaterThan(60);
      const card = await page.locator(".sp-card").first().boundingBox();
      expect(card && Math.abs(card.width - 64) <= 2 && Math.abs(card.height - 90) <= 2).toBeTruthy();
      await shot(page, "starpeaks-mid-1440");
      await page.setViewportSize({ width: 390, height: 844 });
    }
  }
  await expect(page.locator("[data-result='win']")).toBeVisible();
  await expect(page.locator(".share-card")).toContainText("Tonight:");
  await expect(page.locator(".share-card")).toContainText("best streak");
  await expect(page.locator(".sp-tray")).toHaveCount(0);
  await page.waitForTimeout(320);
  await shot(page, "starpeaks-results-390");
});

test("starpeaks shows each signed-off card back", async ({ page }) => {
  const backs = [
    ["starpeaks_card_back.astral_brass", "back-brass", "starpeaks-back-astral-brass"],
    ["starpeaks_card_back.pressed_fern", "back-fern", "starpeaks-back-pressed-fern"],
    ["starpeaks_card_back.silver_crescent", "back-crescent", "starpeaks-back-silver-crescent"],
  ] as const;
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [id, klass, name] of backs) {
    await page.addInitScript((saved) => localStorage.setItem("cinderlamp.v1", saved), JSON.stringify({
      version: 3,
      howToSeen: true,
      settings: { theme: "mistlit-garden" },
      account: { ownedCustomizations: [id], active: { starpeaks_card_back: id } },
    }));
    await page.goto("/");
    await page.locator("[data-avenue='starpeaks']").click();
    await expect(page.locator(`.sp-card.${klass}`).first()).toBeVisible();
    await shot(page, name);
  }
});
