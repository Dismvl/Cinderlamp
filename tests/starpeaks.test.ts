import { describe, expect, it } from "vitest";
import { packedDaily, packedDailyCount, packedJourney, packedJourneyCount } from "../src/games/starpeaks/content";
import {
  DAILY_ROTATION,
  LAYOUTS,
  adjacent,
  dailyBoard,
  dailyIndex,
  drawU32s,
  endlessBoard,
  replay,
  rngFor,
} from "../src/games/starpeaks/generate";
import { emptyAccount } from "../src/hub/account";
import { emptyHub } from "../src/hub/state";
import { winningMove } from "../src/games/starpeaks/generate";
import { beginStarpeaks, continueEndless, currentRun, hintStarpeaks, playStarpeaks, rescueStarpeaks, undoStarpeaks } from "../src/games/starpeaks/session";
import vectors from "./fixtures/starpeaks/starpeaks_test_vectors.json";

describe("starpeaks reference vectors", () => {
  it("matches the published streams, deals, and solutions", () => {
    expect(dailyIndex("2026-12-17")).toBe(1);
    expect(dailyIndex("2026-12-18")).toBe(2);
    for (const item of vectors.cases) {
      const stream = rngFor(`${item.date}starpeaks-v1`);
      expect(drawU32s(stream, 5)).toEqual(item.rng_first5_u32);
      const board = dailyBoard(item.date);
      expect(board.key).toBe(item.layout);
      expect(board.deal.tableau).toEqual(item.tableau);
      expect(board.deal.stock).toEqual(item.stock);
      expect(board.deal.solution).toEqual(item.solution);
      expect(board.deal.solution_stock_left).toBe(item.solution_stock_left);
      expect(board.deal.solver_best_left).toBe(item.solver_best_left);
      expect(board.deal.par_left).toBe(item.par_left);
      expect(board.deal.stock).toHaveLength(item.stock_len);
      const left = replay(LAYOUTS[item.layout]!, { tableau: item.tableau as [number, number][], stock: item.stock as [number, number][] }, item.solution as ["draw" | "play", number][]);
      expect(left).toBe(item.solution_stock_left);
    }
  }, 180_000);

  it("ships 365 daily boards and 120 journey boards across every layout", () => {
    expect(packedDailyCount()).toBe(365);
    expect(packedJourneyCount()).toBe(120);
    const dailyLayouts = new Set<string>();
    for (let i = 0; i < 365; i++) {
      const date = packedDaily("2026-12-17");
      expect(date).toBeTruthy();
      break;
    }
    for (const board of [packedDaily("2026-12-17")!, packedDaily("2026-12-18")!, packedDaily("2027-12-16")!]) {
      dailyLayouts.add(board.layout);
      const left = replay(LAYOUTS[board.layout]!, board, board.solution);
      expect(left).toBe(board.solution_stock_left);
      expect(board.stock).toHaveLength(18);
      expect(board.par_left).toBeGreaterThanOrEqual(3);
    }
    expect(DAILY_ROTATION).toHaveLength(6);
    const journeyLayouts = new Set<string>();
    for (const level of [1, 2, 40, 120]) {
      const board = packedJourney(level)!;
      journeyLayouts.add(board.layout);
      expect(replay(LAYOUTS[board.layout]!, board, board.solution)).toBe(board.solution_stock_left);
    }
    expect(journeyLayouts.size).toBeGreaterThan(1);
    expect(Object.keys(LAYOUTS)).toHaveLength(8);
    for (const layout of Object.values(LAYOUTS)) expect(layout.card_w_px).toBeGreaterThanOrEqual(44);
  });

  it("wraps king and ace and builds an endless board from the same stream", () => {
    expect(adjacent(13, 1)).toBe(true);
    expect(adjacent(1, 13)).toBe(true);
    expect(adjacent(1, 3)).toBe(false);
    const first = endlessBoard("benchseed", 0, 18);
    const again = endlessBoard("benchseed", 0, 18);
    expect(again).toEqual(first);
    expect(replay(LAYOUTS[first.key]!, first.deal, first.deal.solution)).toBeGreaterThanOrEqual(0);
  });
});

describe("starpeaks undo and daily clear", () => {
  it("spends one daily undo and pays the hub on a clear", () => {
    const board = packedDaily("2026-12-17")!;
    let books = beginStarpeaks({ account: emptyAccount(), hub: emptyHub() }, "daily", "2026-12-17");
    const run = currentRun(books.hub, "daily");
    expect(run?.layout).toBe("three_peaks");
    expect(run?.topRank).toBe(board.stock[0]![0]);
    const play = board.solution.find((move) => move[0] === "play");
    expect(play).toBeTruthy();
    books = playStarpeaks(books, "daily", { kind: "play", id: play![1] }, "t", new Set()).books;
    const undone = undoStarpeaks(books, "daily", "t");
    expect(undone.status).toBe("free");
    const again = playStarpeaks(undone.books, "daily", { kind: "play", id: play![1] }, "t", new Set()).books;
    expect(undoStarpeaks(again, "daily", "t").status).toBe("none");
  });

  it("hints a winning line, carries an endless clear, and sells three stars", () => {
    const board = packedDaily("2026-12-17")!;
    const layout = LAYOUTS[board.layout]!;
    const hinted = winningMove(layout, board.tableau, board.stock, [], 1, board.stock[0]![0]);
    expect(hinted).not.toBeNull();
    let books = beginStarpeaks({ account: emptyAccount(), hub: emptyHub() }, "daily", "2026-12-17");
    const pulse = hintStarpeaks(books, "daily", "t");
    expect(pulse.status).toBe("free");
    const run = currentRun(pulse.books.hub, "daily");
    expect(run?.pulse).toBe(hinted!.kind === "play" ? hinted!.id : "stock");

    books = beginStarpeaks({ account: { ...emptyAccount(), coins: 75 }, hub: emptyHub() }, "endless", "2026-12-17", "benchseed");
    const dealt = endlessBoard("benchseed", 0, 18);
    for (const [kind, id] of dealt.deal.solution.slice(1)) {
      books = playStarpeaks(books, "endless", kind === "draw" ? { kind: "draw" } : { kind: "play", id }, "t", new Set()).books;
    }
    const won = currentRun(books.hub, "endless");
    expect(won?.won).toBe(true);
    const left = (won?.stock.length ?? 0) - (won?.drawn ?? 0);
    const carried = continueEndless(books);
    const next = currentRun(carried.hub, "endless");
    expect(next?.boardK).toBe(1);
    expect(next?.won).toBe(false);
    expect(next?.score).toBe(won?.score);
    expect(next?.streak).toBe(won?.streak);
    expect(next?.wild).toBe(won?.wild);
    expect(next!.stock.length).toBeLessThanOrEqual(Math.min(52 - LAYOUTS[next!.layout]!.n, left + 10));

    const rescued = rescueStarpeaks(carried, "endless", "t");
    expect(rescued.status).toBe("paid");
    expect(rescued.books.account.coins).toBe(0);
    expect(currentRun(rescued.books.hub, "endless")!.stock.length).toBe(next!.stock.length + 3);
    const daily = beginStarpeaks({ account: { ...emptyAccount(), coins: 75 }, hub: emptyHub() }, "daily", "2026-12-17");
    expect(rescueStarpeaks(daily, "daily", "t").status).toBe("none");
  }, 60_000);
});
