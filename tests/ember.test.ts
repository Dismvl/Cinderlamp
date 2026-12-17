import { describe, expect, it } from "vitest";
import { emptyAccount } from "../src/hub/account";
import { emptyHub } from "../src/hub/state";
import { EMBER } from "../src/games/ember/config";
import {
  dailyStreams,
  drawU32s,
  moveFloor,
  moveGame,
  newDaily,
  parMoves,
  seedWords,
  slideLine,
  spawnValueSequence,
  targetValue,
  undoGame,
  valuesOf,
} from "../src/games/ember/engine";
import { asRun, beginRun, playDir, playUndo, type EmberBooks } from "../src/games/ember/session";
import { contrastRatio, tierFor, tiersFor } from "../src/games/ember/skins";
import vectors from "./fixtures/ember/ember_2048_test_vectors.json";

describe("ember reference vectors", () => {
  it("reproduces every published vector", () => {
    for (const item of vectors.cases) {
      expect(seedWords(`${item.date}ember2048-v1`)).toEqual(item.sha256_words_le);
      const streams = dailyStreams(item.date);
      expect(drawU32s(streams.cell, 5)).toEqual(item.cell_first5_u32);
      expect(drawU32s(streams.value, 5)).toEqual(item.value_first5_u32);
      expect(valuesOf(newDaily(item.date).board)).toEqual(item.start_board);
      expect(spawnValueSequence(item.date, 20)).toEqual(item.first20_spawn_values);
      expect(targetValue(item.date)).toBe(item.target);
      expect(moveFloor(item.date)).toBe(item.move_floor);
      expect(parMoves(item.date)).toBe(item.par_moves);
      let game = newDaily(item.date);
      for (const step of item.move_trace) {
        const moved = moveGame(game, step.dir as "left");
        game = moved.game;
        expect(moved.moved, `${item.date} ${step.dir}`).toBe(step.moved);
        expect(valuesOf(game.board), `${item.date} ${step.dir}`).toEqual(step.board);
        expect(game.score).toBe(step.score);
        expect(game.moves).toBe(step.moves);
      }
    }
  });

  it("restores both streams on undo", () => {
    let game = newDaily("2026-12-17");
    const first = moveGame(game, "left");
    expect(first.moved).toBe(true);
    game = first.game;
    const again = moveGame(game, "left");
    const after = again.game;
    const undone = undoGame(after);
    expect(undone.ok).toBe(true);
    const redone = moveGame(undone.game, "left");
    expect(valuesOf(redone.game.board)).toEqual(valuesOf(after.board));
    expect(redone.game.cell).toEqual(after.cell);
    expect(redone.game.value).toEqual(after.value);
    expect(redone.game.score).toBe(after.score);
    const twice = undoGame(undone.game);
    expect(twice.ok).toBe(false);
  });

  it("merges each tile once and ignores a swipe that changes nothing", () => {
    expect(slideLine([2, 2, 2, 2])).toEqual({ line: [4, 4, 0, 0], score: 8, merges: 2 });
    expect(slideLine([2, 2, 4, 0])).toEqual({ line: [4, 4, 0, 0], score: 4, merges: 1 });
    expect(slideLine([4, 0, 4, 4])).toEqual({ line: [8, 4, 0, 0], score: 8, merges: 1 });
    expect(slideLine([8, 8, 8, 0])).toEqual({ line: [16, 8, 0, 0], score: 16, merges: 1 });
    const game = newDaily("2026-12-17");
    game.board = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const ignored = moveGame(game, "left");
    expect(ignored.moved).toBe(false);
    expect(ignored.game).toBe(game);
  });
});

describe("ember undo caps and contrast", () => {
  const books = (): EmberBooks => ({ account: emptyAccount(), hub: emptyHub() });

  it("allows one daily undo and three free endless undos, then a paid fourth", () => {
    const opened = playDir(beginRun(books(), "daily", "2026-12-17"), "daily", "left", "t", new Set());
    expect(asRun(opened.hub.ember.daily)?.moves).toBe(1);
    const once = playUndo(opened, "daily", "t");
    expect(once.status).toBe("free");
    const moved = playDir(once.books, "daily", "down", "t", new Set());
    expect(playUndo(moved, "daily", "t").status).toBe("none");

    let endless = beginRun(books(), "endless", "2026-12-17", "00112233445566778899aabbccddeeff");
    const start = asRun(endless.hub.ember.endless)!;
    const dir = (["left", "right", "up", "down"] as const).find((candidate) => moveGame(start, candidate).moved);
    expect(dir).toBeTruthy();
    for (let i = 0; i < 3; i++) {
      endless = playDir(endless, "endless", dir!, "t", new Set());
      const step = playUndo(endless, "endless", "t");
      expect(step.status).toBe("free");
      endless = step.books;
    }
    endless = playDir(endless, "endless", dir!, "t", new Set());
    expect(playUndo({ ...endless, account: emptyAccount() }, "endless", "t").status).toBe("broke");
    const paid = playUndo({ ...endless, account: { ...emptyAccount(), coins: 60 } }, "endless", "t");
    expect(paid.status).toBe("paid");
    expect(paid.books.account.coins).toBe(0);
    expect(playUndo({ ...endless, account: { ...emptyAccount(), isAllAccessMember: true } }, "endless", "t").status).toBe("free");
  });

  it("keeps numeral contrast at 4.5 or better", () => {
    for (const ref of ["ember2048_tile_skin.ember_default", "ember2048_tile_skin.terracotta_hearth", "ember2048_tile_skin.frosted_glass", "ember2048_tile_skin.brass_sconce"]) {
      for (const tier of tiersFor(ref)) {
        expect(contrastRatio(tier.ink, tier.fill), `${ref} ${tier.value}`).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(tierFor("ember2048_tile_skin.ember_default", 2).ink).toBe("#2B2118");
    expect(tierFor("ember2048_tile_skin.ember_default", 4096).fill).toBe("#1C1830");
    expect(EMBER.dailyFreeUndos).toBe(1);
    expect(EMBER.endlessFreeUndos).toBe(3);
    expect(EMBER.slideMs).toBe(110);
  });

  it("locks the daily score on the move that first builds the target", () => {
    const date = "2026-12-17";
    const opened = beginRun(books(), "daily", date);
    const run = asRun(opened.hub.ember.daily)!;
    run.board = [7, 7, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    run.moves = moveFloor(date) - 1;
    run.won = false;
    run.clearMoves = null;
    const next = playDir(opened, "daily", "left", "t", new Set());
    const after = asRun(next.hub.ember.daily)!;
    expect(after.clearMoves).toBe(moveFloor(date));
    expect(after.clearMoves).toBe(after.moves);
    expect(after.clearMoves).toBeGreaterThanOrEqual(117);
    expect(after.clearMoves).not.toBe(40);
  });
});
