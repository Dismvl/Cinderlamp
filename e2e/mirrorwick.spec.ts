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
  await page.locator("[data-avenue='mirrorwick']").click();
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
  await page.locator("[data-avenue='mirrorwick']").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const viewport = page.viewportSize();
  for (const name of [/Watch a short ad/, /^Rewind/, /Restart level/]) {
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
  await expect(page.locator("[data-stuck-state]")).toHaveAttribute("data-stuck-state", "A");
  await expect(page.locator("[data-primary]")).toHaveAttribute("data-primary", "pay");
  await expect(dialog.getByRole("button", { name: "Close" })).toBeVisible();
  await shot(page, "mirrorwick-stuck-390");
});

const STUCK_CASES = [
  { id: "A", coins: 420, tokens: 3, lives: 4, freeRewinds: 2, added: false, firstStuck: false, primary: "pay" },
  { id: "B", coins: 420, tokens: 2, lives: 4, freeRewinds: 0, added: false, firstStuck: false, primary: "pay" },
  { id: "C1", coins: 420, tokens: 0, lives: 4, freeRewinds: 0, added: false, firstStuck: false, primary: "pay" },
  { id: "C2", coins: 90, tokens: 0, lives: 4, freeRewinds: 0, added: false, firstStuck: false, primary: "pay" },
  { id: "D", coins: 200, tokens: 3, lives: 5, freeRewinds: 2, added: false, firstStuck: true, primary: "starter" },
  { id: "E", coins: 420, tokens: 2, lives: 3, freeRewinds: 0, added: true, firstStuck: false, primary: "none" },
  { id: "F", coins: 420, tokens: 2, lives: 0, freeRewinds: 0, added: false, firstStuck: false, primary: "pay", nextLife: "24:10" },
];

for (const item of STUCK_CASES) {
  test(`stuck sheet state ${item.id}`, async ({ page }) => {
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
      freeRewinds: item.freeRewinds,
      tokens: item.tokens,
      lives: item.lives,
      firstStuck: item.firstStuck,
      nextLife: "nextLife" in item ? item.nextLife : undefined,
      added: item.added,
      won: false,
      credited: false,
    };
    await page.addInitScript((saved) => {
      localStorage.setItem("cinderlamp.v1", saved);
    }, JSON.stringify({
      version: 2,
      howToSeen: true,
      settings: { theme: "mistlit-garden" },
      account: { coins: item.coins },
      hub: { mirrorwick: { solved: 0, run } },
    }));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.locator("[data-avenue='mirrorwick']").click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute("data-stuck-state", item.id);
    await expect(dialog).toHaveAttribute("data-primary", item.primary);
    await expect(dialog.getByRole("button", { name: "Close" })).toBeVisible();
    if (item.id === "E") {
      await expect(dialog.getByRole("button", { name: /Watch an ad/i })).toHaveCount(0);
      await expect(dialog.getByRole("button", { name: "Watch a short ad" })).toHaveCount(0);
    } else {
      await expect(dialog.getByRole("button", { name: "Watch a short ad" })).toBeVisible();
    }
    await expect(dialog).toContainText(`You have ${item.coins} Coins`);
    if (item.id === "C1") await expect(dialog).toContainText("Buy 3 & rewind · 150 coins");
    if (item.id === "C1") await expect(dialog).not.toContainText("50 Coins");
    if (item.id === "B") await expect(dialog).toContainText("Uses 1 Step-Back token · you have 2");
    if (item.id === "D") await expect(dialog).toContainText("Free · 2 of 2 left this level");
    if (item.id === "E") {
      await expect(dialog.locator(".stuck-note")).toHaveText("Vial already added");
      await expect(dialog.getByRole("button", { name: "Vial already added" })).toHaveCount(0);
    }
    if (item.id === "F") {
      await expect(dialog).toContainText("Needs 1 life · you have 0 · next life in 24:10");
      await expect(dialog.getByRole("button", { name: "Ad: +1 life" })).toBeVisible();
      await expect(dialog.getByRole("button", { name: /Restart level/ })).toBeDisabled();
    }
    await shot(page, `mirrorwick-stuck-${item.id}`);
  });
}
