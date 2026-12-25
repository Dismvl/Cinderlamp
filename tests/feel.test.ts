import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buzz, HAPTIC } from "../src/feel/haptics";
import { FEEL, emberRim, streakStage } from "../src/feel/tokens";
import { tierFor } from "../src/games/ember/skins";

describe("feel hard rules", () => {
  it("loads tokens from the spec file and keeps the brass rim", () => {
    expect(FEEL.hardRules.screenShake).toBe(false);
    expect(FEEL.hardRules.soundDefault).toBe("muted");
    expect(FEEL.hardRules.minTapTargetPx).toBe(44);
    expect(emberRim(128)).toBe("#E0C99C");
    expect(tierFor("ember2048_tile_skin.ember_default", 128).rim).toBe("#E0C99C");
    expect(streakStage(7).name).toBe("Steady flame");
  });

  it("ships no screen shake and no red flash in the stylesheet", () => {
    const css = readFileSync("src/styles.css", "utf8");
    expect(css).not.toMatch(/screen-shake|@keyframes\s+shake\b/);
    expect(css).not.toMatch(/#(?:f00|ff0000|e00|c00)\b/i);
    expect(css).toContain("min-height: 48px");
  });

  it("keeps haptics behind the setting", () => {
    expect(HAPTIC.success).toEqual([20, 80, 10]);
    expect(() => buzz(false, "success")).not.toThrow();
  });
});
