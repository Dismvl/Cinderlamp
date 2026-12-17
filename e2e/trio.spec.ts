import { execSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const roots = ["/opt/cursor/artifacts/cinderlamp-previews", "/cursor/stores/self/cinderlamp-previews"];

interface Today {
  date: string;
  panes: number[][];
  lanterns: [number, number][];
  candles: Record<string, number>;
}

const today = JSON.parse(execSync("npx vite-node scripts/today.ts", { cwd: "/agent", encoding: "utf8" })) as Today;
const colors = ["rose", "iris", "marigold", "seafoam"];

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

async function assertHits(page: Page): Promise<void> {
  const boxes = await page.locator("[data-hit]").evaluateAll((els) =>
    els.map((el) => {
      const rect = el.getBoundingClientRect();
      return { w: rect.width, h: rect.height, name: el.getAttribute("aria-label") || (el.textContent ?? "").trim().slice(0, 40) };
    }),
  );
  expect(boxes.length).toBeGreaterThan(5);
  for (const box of boxes) {
    expect(box.w, box.name).toBeGreaterThanOrEqual(44);
    expect(box.h, box.name).toBeGreaterThanOrEqual(44);
  }
}

async function skipHowTo(page: Page): Promise<void> {
  await page.goto("/");
  await page.getByRole("button", { name: "Skip" }).click();
  await expect(page.locator("[data-screen=home]")).toBeVisible();
}

test("plays the trio at 390", async ({ page }) => {
  await skipHowTo(page);
  await shot(page, "home-390");
  await page.setViewportSize({ width: 1440, height: 900 });
  await shot(page, "home-1440");
  await page.setViewportSize({ width: 390, height: 844 });

  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page.getByRole("switch", { name: "Live check" })).toHaveAttribute("aria-checked", "false");
  await expect(page.getByRole("switch", { name: "Show timer" })).toHaveAttribute("aria-checked", "false");
  await page.getByRole("button", { name: "Back" }).click();

  await page.getByRole("button", { name: "Play Pondstones" }).click();
  await expect(page.locator(".tile").first()).toBeVisible();
  await expect(page.locator("[data-live=off]")).toBeVisible();
  await expect(page.locator(".halo")).toHaveCount(0);
  const rim = await page.locator(".tile").first().evaluate((el) => {
    const style = getComputedStyle(el);
    let declared = "";
    for (const sheet of document.styleSheets) {
      let rules: CSSRuleList;
      try { rules = sheet.cssRules; } catch { continue; }
      for (const rule of rules) {
        if ("selectorText" in rule && rule.selectorText === ".tile, .lantern-cell, .slot" && "style" in rule) {
          declared = rule.style.getPropertyValue("border");
        }
      }
    }
    return { declared, used: style.borderTopWidth, color: style.borderTopColor, shadow: style.boxShadow };
  });
  expect(rim.color).toBe("rgb(14, 26, 34)");
  expect(rim.declared.startsWith("1.5px")).toBe(true);
  // Chromium's used border-width floors 1.5px to 1px. The inset shadow restores it.
  expect(rim.used === "1.5px" || (rim.used === "1px" && rim.shadow.includes("0.5px"))).toBe(true);
  await assertHits(page);
  await page.setViewportSize({ width: 360, height: 844 });
  await assertHits(page);
  await page.setViewportSize({ width: 390, height: 844 });

  let painted = 0;
  for (const color of [0, 1, 2, 3]) {
    const cells: [number, number][] = [];
    today.panes.forEach((row, r) => row.forEach((value, c) => value === color && cells.push([r, c])));
    if (!cells.length) continue;
    if (color !== 0) await page.locator(`.swatch[data-color="${colors[color]}"]`).click();
    for (const [r, c] of cells) {
      await page.locator(`.tile[data-cell="${r},${c}"]`).click();
      painted += 1;
      if (painted === 2) {
        await shot(page, "panes-390");
        await page.setViewportSize({ width: 1440, height: 900 });
        await shot(page, "panes-1440");
        await page.setViewportSize({ width: 390, height: 844 });
      }
    }
  }
  await expect(page.locator("[data-screen=result]")).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();

  await expect(page.locator(".lantern-cell").first()).toBeVisible();
  await assertHits(page);
  await page.setViewportSize({ width: 360, height: 844 });
  await assertHits(page);
  await page.setViewportSize({ width: 390, height: 844 });
  for (let i = 0; i < today.lanterns.length; i++) {
    const [r, c] = today.lanterns[i]!;
    await page.locator(`.lantern-cell[data-cell="${r},${c}"]`).click();
    if (i === 0) {
      await shot(page, "lanterns-390");
      await page.setViewportSize({ width: 1440, height: 900 });
      await shot(page, "lanterns-1440");
      await page.setViewportSize({ width: 390, height: 844 });
    }
  }
  await expect(page.locator("[data-screen=result]")).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();

  await expect(page.locator(".slot").first()).toBeVisible();
  await assertHits(page);
  await page.setViewportSize({ width: 360, height: 844 });
  await assertHits(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const candles = Object.entries(today.candles);
  for (let i = 0; i < candles.length; i++) {
    const [id, hour] = candles[i]!;
    await page.locator(`[data-candle="${id}"][data-hour="${hour}"]`).click();
    if (i === 0) {
      await shot(page, "candles-390");
      await page.setViewportSize({ width: 1440, height: 900 });
      await shot(page, "candles-1440");
      await page.setViewportSize({ width: 390, height: 844 });
    }
  }
  await expect(page.locator("[data-screen=result]")).toBeVisible();
  await page.getByRole("button", { name: "Today's garden" }).click();
  await expect(page.locator("[data-screen=trio]")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Today's garden is lit" })).toBeVisible();
  await expect(page.locator("canvas.share-card")).toHaveAttribute("data-ready", "yes");
  const alt = await page.locator("canvas.share-card").getAttribute("aria-label");
  expect(alt ?? "").toContain("Cinderlamp");
  expect(alt ?? "").not.toMatch(/rose|iris|marigold/i);
  await shot(page, "trio-390");
  await page.setViewportSize({ width: 1440, height: 900 });
  await shot(page, "trio-1440");
});

test("reloads after the network drops", async ({ page, context }) => {
  await page.goto("/");
  await page.waitForFunction(() => "serviceWorker" in navigator);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect(page.getByRole("button", { name: "Skip" })).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("button", { name: "Skip" })).toBeVisible();
});
