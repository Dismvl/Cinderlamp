import { describe, expect, it } from "vitest";
import { BLOCKGAME_ENABLED } from "../src/games/blockgame/flag";
import { dailyStreams, drawU32s, emptyBoard, GAME_ID, N } from "../src/games/blockgame/engine";

describe("blockgame scaffold", () => {
  it("stays flagged off and uses an 8 by 8 board", () => {
    expect(BLOCKGAME_ENABLED).toBe(false);
    expect(GAME_ID).toBe("blockgame");
    expect(N).toBe(8);
    const board = emptyBoard();
    expect(board.rows).toHaveLength(8);
    expect(board.rows.every((row) => row === "........")).toBe(true);
  });

  it("matches the reference sim streams for two seeds", () => {
    expect(drawU32s(dailyStreams("2026-12-17").deal, 5)).toEqual([3856674649, 3968784579, 562096395, 4114392918, 2108873095]);
    expect(drawU32s(dailyStreams("2026-12-18").deal, 5)).toEqual([1562006442, 3514126042, 1105148878, 383273947, 1720887746]);
  });
});
