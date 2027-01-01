import { readFileSync } from "node:fs";
import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { HUB_V1_EPOCH, puzzleDateFrom, puzzleNumber } from "../src/core/time";
import { settleFade } from "./settle";

const bank = JSON.parse(readFileSync("src/games/almanac/bank.json", "utf8")) as {
  days: { theme_title: string; clues: { answer: string; clue: string }[] }[];
};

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

test("the daily page takes the keyboard and shares a result", async ({ page }) => {
  const date = puzzleDateFrom(new Date());
  const number = puzzleNumber(date, HUB_V1_EPOCH);
  const day = bank.days[(number - 1) % bank.days.length]!;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: /Almanac/ }).click();
  const screen = page.locator("[data-screen='almanac']");
  await expect(screen).toBeVisible();
  await expect(screen).toContainText(day.theme_title);
  await expect(screen).toContainText("1 of 5");
  await expect(screen).toContainText("Tap stones to spell the answer.");
  await page.keyboard.type(day.clues[0]!.answer.slice(0, 3), { delay: 220 });
  await expect(page.locator("[data-blank='2']")).toHaveText(day.clues[0]!.answer[2]!);
  await shot(page, "almanac-mid-390");
  for (let index = 0; index < day.clues.length; index++) {
    const clue = day.clues[index]!;
    if (index === 0) await page.keyboard.type(clue.answer.slice(3), { delay: 220 });
    else await page.keyboard.type(clue.answer, { delay: 220 });
    await page.evaluate(() => {
      const active = document.activeElement;
      if (active instanceof HTMLElement) active.blur();
    });
    await page.keyboard.press("Enter");
    const next = page.getByRole("button", { name: index === 4 ? "See the page" : "Next" });
    await expect(next).toBeEnabled({ timeout: 5_000 });
    await next.click();
  }
  const result = page.locator("[data-screen='almanac-result']");
  await expect(result).toBeVisible();
  await expect(result).toContainText("5 of 5 solved");
  await expect(result.locator(".share-card")).toContainText(`Almanac #${number}`);
  await expect(result.locator(".share-card")).not.toContainText(day.clues[0]!.answer);
  await settleFade(page, ".result-enter");
  await shot(page, "almanac-results-390");
  await page.setViewportSize({ width: 1440, height: 900 });
  await settleFade(page, ".result-enter");
  await shot(page, "almanac-results-1440");
});
