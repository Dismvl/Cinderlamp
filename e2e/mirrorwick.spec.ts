import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { puzzleDateFrom } from "../src/core/time";
import { TUTORIALS, generateDaily } from "../src/games/mirrorwick/daily";
import { move, parseLevel } from "../src/games/mirrorwick/rules";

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

test("mirrorwick pours on both boards", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("cinderlamp.v1", JSON.stringify({ version: 1, howToSeen: true, settings: { theme: "mistlit-garden" } }));
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: /Mirrorwick/ }).click();
  await expect(page.locator("[data-screen='mirrorwick']")).toBeVisible();
  await expect(page.getByRole("heading", { name: "The room" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "The reflection" })).toBeVisible();
  await expect(page.locator("[data-stuck]")).toHaveAttribute("data-stuck", "no");
  const vials = page.locator(".vial");
  const count = await vials.count();
  expect(count).toBeGreaterThan(3);
  for (let i = 0; i < count; i++) {
    const box = await vials.nth(i).boundingBox();
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  }
  await shot(page, "mirrorwick-390");

  const level = generateDaily(puzzleDateFrom(new Date()));
  let pair: [number, number] | null = null;
  for (let i = 0; i < level.room.length && !pair; i++) {
    for (let j = 0; j < level.room.length; j++) {
      if (move({ room: level.room, mirror: level.mirror }, i, j, level.C)) {
        pair = [i, j];
        break;
      }
    }
  }
  if (!pair) throw new Error("daily has no pour");
  await page.getByRole("button", { name: `The room vial ${pair[0] + 1}` }).click();
  await page.getByRole("button", { name: `The reflection vial ${pair[1] + 1}` }).click();
  await expect(page.locator("[data-moves]")).toHaveAttribute("data-moves", "1");

  await page.setViewportSize({ width: 360, height: 780 });
  const narrow = await page.locator(".vial").first().boundingBox();
  expect(narrow?.width ?? 0).toBeGreaterThanOrEqual(44);
});

test("stuck modal keeps its actions on the sheet", async ({ page }) => {
  const fatal = parseLevel(TUTORIALS[4]);
  const dead = move({ room: fatal.room, mirror: fatal.mirror }, 0, 3, fatal.C);
  if (!dead) throw new Error("fatal pour missing");
  const run = {
    mode: "daily",
    date: puzzleDateFrom(new Date()),
    tutorial: 0,
    C: fatal.C,
    par: null,
    room: dead.room,
    mirror: dead.mirror,
    startRoom: fatal.room,
    startMirror: fatal.mirror,
    past: [{ room: fatal.room, mirror: fatal.mirror }],
    moves: 1,
    freeRewinds: 2,
    added: false,
    won: false,
    credited: false,
  };
  await page.addInitScript((saved) => {
    localStorage.setItem("cinderlamp.v1", JSON.stringify({
      version: 2,
      howToSeen: true,
      settings: { theme: "mistlit-garden" },
      hub: { mirrorwick: { solved: 0, run: saved } },
    }));
  }, run);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: /Mirrorwick/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const viewport = page.viewportSize();
  for (const name of [/vial to both/i, /^Rewind/, /^Restart$/]) {
    const button = dialog.getByRole("button", { name });
    await expect(button).toBeVisible();
    const box = await button.boundingBox();
    expect(box).toBeTruthy();
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual((viewport?.height ?? 844) - 4);
    const sheet = await dialog.boundingBox();
    expect(box!.y).toBeGreaterThanOrEqual(sheet!.y);
    expect(box!.y + box!.height).toBeLessThanOrEqual(sheet!.y + sheet!.height + 1);
  }
  await shot(page, "mirrorwick-stuck-390");
});
