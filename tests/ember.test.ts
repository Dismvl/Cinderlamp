import { describe, expect, it } from "vitest";
import { emptyAccount } from "../src/hub/account";
import { emptyHub } from "../src/hub/state";
import { EMBER } from "../src/games/ember/config";
import { gridOf, hasMove, moveEmber, runFromGrid, slideLine, startEmber, undoEmber, type EmberRun } from "../src/games/ember/engine";
import { playDir, playUndo, type EmberBooks } from "../src/games/ember/session";
import { contrastRatio, tierFor, tiersFor } from "../src/games/ember/skins";
import { progressOf } from "../src/hub/account";

const row = (values: number[]) => [values, [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];

describe("ember rules", () => {
  it("merges each tile once", () => {
    expect(slideLine([2, 2, 2, 2])).toEqual({ line: [4, 4, 0, 0], score: 8, merges: 2 });
    expect(slideLine([4, 4, 8, 8])).toEqual({ line: [8, 16, 0, 0], score: 24, merges: 2 });
    expect(slideLine([8, 8, 8, 8])).toEqual({ line: [16, 16, 0, 0], score: 32, merges: 2 });
    expect(slideLine([2, 2, 2, 0])).toEqual({ line: [4, 2, 0, 0], score: 4, merges: 1 });
    expect(slideLine([4, 2, 2, 0])).toEqual({ line: [4, 4, 0, 0], score: 4, merges: 1 });
    const right = moveEmber(runFromGrid(row([0, 0, 2, 2])), "right");
    expect(right.score).toBe(4);
    expect(right.tiles.some((tile) => tile.value === 4 && tile.r === 0 && tile.c === 3)).toBe(true);
    const down = moveEmber(runFromGrid([[2, 0, 0, 0], [2, 0, 0, 0], [4, 0, 0, 0], [4, 0, 0, 0]]), "down");
    expect(down.score).toBe(4 + 8);
    expect(down.tiles.some((tile) => tile.value === 4 && tile.c === 0 && tile.r === 2)).toBe(true);
    expect(down.tiles.some((tile) => tile.value === 8 && tile.c === 0 && tile.r === 3)).toBe(true);
  });

  it("spawns the same tiles for the same seed", () => {
    const a = startEmber({ mode: "daily", seed: 42, target: 128 });
    const b = startEmber({ mode: "daily", seed: 42, target: 128 });
    expect(gridOf(a)).toEqual(gridOf(b));
    let left = a;
    let right = b;
    for (const dir of ["left", "down", "left", "right", "up"] as const) {
      left = moveEmber(left, dir);
      right = moveEmber(right, dir);
    }
    expect(gridOf(left)).toEqual(gridOf(right));
    expect(left.score).toBe(right.score);
    const other = startEmber({ mode: "daily", seed: 99, target: 128 });
    expect(gridOf(other)).not.toEqual(gridOf(a));
    let twos = 0;
    let fours = 0;
    for (let seed = 1; seed <= 200; seed++) {
      for (const tile of startEmber({ mode: "endless", seed }).tiles) {
        expect([2, 4]).toContain(tile.value);
        if (tile.value === 4) fours += 1;
        else twos += 1;
      }
    }
    const rate = fours / (twos + fours);
    expect(rate).toBeGreaterThan(0.03);
    expect(rate).toBeLessThan(0.22);
  });

  it("allows one free undo, then a paid one, and voids Pure Run", () => {
    const start = runFromGrid(row([2, 2, 0, 0]), { rng: 5, nextId: 8 });
    const moved = moveEmber(start, "left");
    expect(moved).not.toBe(start);
    expect(moved.pure).toBe(true);
    const back = undoEmber(moved);
    expect(gridOf(back)).toEqual(gridOf(start));
    expect(back.rng).toBe(5);
    expect(back.pure).toBe(false);
    expect(back.undosUsed).toBe(1);
    expect(gridOf(moveEmber(back, "left"))).toEqual(gridOf(moved));

    const books = withRun(moved);
    const free = playUndo(books, "endless", "t");
    expect(free.status).toBe("free");
    expect(currentPure(free.books)).toBe(false);
    const again = playDir(free.books, "endless", "left", "t", new Set());
    const broke = playUndo({ ...again, account: emptyAccount() }, "endless", "t");
    expect(broke.status).toBe("broke");
    expect(broke.books.account.credits).toBe(0);
    expect(gridOf(must(broke.books))).toEqual(gridOf(must(again)));
    const rich = { ...again, account: { ...again.account, credits: 25 } };
    const paid = playUndo(rich, "endless", "t");
    expect(paid.status).toBe("paid");
    expect(paid.books.account.credits).toBe(0);
    expect(currentPure(paid.books)).toBe(false);
  });

  it("ends when nothing can slide and clears a pure daily", () => {
    const stuck = [
      [2, 4, 2, 4],
      [4, 2, 4, 2],
      [2, 4, 2, 4],
      [4, 2, 4, 2],
    ];
    const run = runFromGrid(stuck);
    expect(hasMove(run.tiles)).toBe(false);
    expect(run.over).toBe(true);
    expect(moveEmber(run, "left")).toBe(run);

    const ready = runFromGrid(row([64, 64, 0, 0]), { mode: "daily", date: "2026-12-17", target: 128, pure: true, rng: 3, nextId: 6 });
    const endless = playDir(withRun({ ...ready, target: null, date: null }), "endless", "left", "t", new Set());
    expect(must(endless).won).toBe(false);
    expect(endless.hub.cleared["2026-12-17"]).toBeUndefined();
    const dailyBooks = withRun(ready, "daily");
    const cleared = playDir(dailyBooks, "daily", "left", "t", new Set());
    expect(must(cleared).won).toBe(true);
    expect(must(cleared).pure).toBe(true);
    expect(cleared.hub.cleared["2026-12-17"]).toEqual(["ember"]);
    expect(cleared.account.credits).toBe(8);
    expect(progressOf(cleared.account, "first-light").status).toBe("unlocked");
    expect(progressOf(cleared.account, "pure-run").status).toBe("unlocked");
    expect(cleared.hub.ember.pureClears).toBe(1);
  });
});

describe("ember skins", () => {
  it("keeps numeral contrast and never puts near-white on a light tile", () => {
    for (const ref of ["skin:ember-glow", "skin:ember-hearth"]) {
      for (const tier of tiersFor(ref)) {
        expect(contrastRatio(tier.bg, tier.text)).toBeGreaterThanOrEqual(4.5);
        const light = contrastRatio(tier.bg, "#17111F") >= 4.5 && contrastRatio(tier.bg, "#EEF4EF") < 4.5;
        if (light) expect(tier.text).toBe("#17111F");
        expect(tier.text === "#FFFFFF" || tier.text === "#fff").toBe(false);
      }
      expect(tierFor(ref, 4096).at).toBe(2048);
    }
    expect(EMBER.slideMs).toBeGreaterThanOrEqual(100);
    expect(EMBER.slideMs).toBeLessThanOrEqual(150);
    expect(EMBER.freeUndos).toBe(1);
    expect(EMBER.spawnTwoChance).toBe(0.9);
  });
});

function withRun(run: EmberRun, mode: "daily" | "endless" = "endless"): EmberBooks {
  const hub = emptyHub();
  const stored = { ...run, mode };
  if (mode === "daily") hub.ember.daily = stored;
  else hub.ember.endless = stored;
  return { account: emptyAccount(), hub };
}

function must(books: EmberBooks): EmberRun {
  const run = (books.hub.ember.endless ?? books.hub.ember.daily) as EmberRun;
  return run;
}

function currentPure(books: EmberBooks): boolean {
  return must(books).pure;
}
