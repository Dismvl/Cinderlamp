import { describe, expect, it } from "vitest";
import { dailyTier } from "../src/games/blockgame/engine";
import { shareCard, type BlockRun } from "../src/games/blockgame/session";
import { HEARTH, stageLabel } from "../src/ui/fyrnshare";

function run(score: number): BlockRun {
  return {
    mode: "daily",
    board: [0, 0, 0, 0, 0, 0, 0, 0],
    dew: [],
    tray: [null, null, null],
    trayNo: 1,
    score,
    placements: 1,
    combo: 0,
    maxCombo: 2,
    linesTotal: 3,
    maxLinesMove: 1,
    blooms: 0,
    boardClears: 0,
    swapsUsed: 0,
    continuesUsed: 0,
    deal: [1, 2, 3, 4],
    swap: [1, 2, 3, 4],
    dewdrop: [1, 2, 3, 4],
    date: "2026-12-24",
    runSeed: null,
    attempt: 1,
    targetReached: score >= 200,
    scoreAtTarget: null,
    placementsAtTarget: null,
    credited: true,
    practice: false,
    keepGlowing: false,
    spendIds: [],
  };
}

describe("Fyrn share stages", () => {
  it("labels every stage and keeps the share text in step", () => {
    const cases = [
      [120, "The coals cooled"],
      [200, "Kindled"],
      [660, "Glowing"],
      [1200, "Blazing"],
    ] as const;
    for (const [score, label] of cases) {
      expect(stageLabel(score)).toBe(label);
      expect(dailyTier(score)).toBe(score >= 1200 ? 3 : score >= 660 ? 2 : score >= 200 ? 1 : 0);
      const text = shareCard(run(score), 8);
      if (score >= 200) expect(text).toContain(label);
      else expect(text).toContain("120 points");
      expect(text).toContain("Fyrn");
    }
  });

  it("keeps the share grid on hearth coal tones", () => {
    expect(HEARTH.coal).toBe("#4A3A30");
    expect(HEARTH.amber).toBe("#F3A97A");
    expect(HEARTH.ash).toBe("#2B2622");
    const wax = ["#D66975", "#5C80D2", "#F9DC58", "#94E2E1"];
    for (const fill of Object.values(HEARTH)) expect(wax).not.toContain(fill);
  });
});
