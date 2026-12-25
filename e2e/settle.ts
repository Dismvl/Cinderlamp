import type { Page } from "@playwright/test";

/** Wait until a fade has finished, and at least 250ms, so stills are not mid-animation. */
export async function settleFade(page: Page, selector: string): Promise<void> {
  const start = Date.now();
  const idle = (sel: string) => {
    const nodes = [...document.querySelectorAll(sel)];
    if (nodes.length === 0) return false;
    return nodes.every((node) => node.getAnimations({ subtree: true }).every((anim) => anim.playState === "finished" || anim.playState === "idle"));
  };
  await page.waitForFunction(idle, selector);
  const remain = 250 - (Date.now() - start);
  if (remain > 0) await page.waitForTimeout(remain);
  await page.waitForFunction(idle, selector);
}

/** Sheet fade only. Particle loops are ignored so the still can show them. */
export async function settleSheet(page: Page): Promise<void> {
  await page.waitForTimeout(300);
  await page.waitForFunction(() => {
    const sheet = document.querySelector(".sheet");
    if (!sheet) return false;
    return sheet.getAnimations().every((anim) => anim.playState !== "running");
  });
}
