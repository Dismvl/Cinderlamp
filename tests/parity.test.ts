import { describe, expect, it } from "vitest";
import { withReseed } from "../src/core/daily";
import { candlesGenerate, type CandlesBoard } from "../src/mechanics/candles";
import { lanternsGenerate, type LanternsBoard } from "../src/mechanics/lanterns";
import { panesGenerate, type PanesBoard, type PanesClue } from "../src/mechanics/panes";
import raw from "./fixtures/parity.json";

type Fixture<T> = T & { seedUsed: number; reseeds: number };

const fixture = raw as unknown as {
  panes: Record<string, Record<string, Fixture<PanesBoard>>>;
  lanterns: Record<string, Record<string, Fixture<LanternsBoard>>>;
  candles: Record<string, Record<string, Fixture<CandlesBoard>>>;
};

function sortClues(clues: PanesClue[]): PanesClue[] {
  return clues.map((clue) => ({ ...clue, set: [...clue.set].sort((a, b) => a - b) })).sort((a, b) => a.r - b.r || a.c - b.c);
}

describe("trio.py parity", () => {
  for (const tier of ["mon", "wed", "sun"]) {
    for (const seed of ["1", "2", "42"]) {
      it(`panes ${tier} ${seed}`, () => {
        const expected = fixture.panes[tier]![seed]!;
        const got = withReseed(panesGenerate, tier, Number(seed));
        expect(got).not.toBeNull();
        expect(got!.board.n).toBe(expected.n);
        expect(got!.board.k).toBe(expected.k);
        expect(got!.board.sol).toEqual(expected.sol);
        expect(sortClues(got!.board.clues)).toEqual(sortClues(expected.clues));
        expect(got!.board.grade.rounds).toBe(expected.grade.rounds);
        expect(got!.board.grade.t2).toBe(expected.grade.t2);
        expect(got!.board.grade.score).toBe(expected.grade.score);
        expect(got!.board.grade.density).toBeCloseTo(expected.grade.density, 5);
        expect(got!.board.attempts).toBe(expected.attempts);
        expect(got!.seedUsed).toBe(expected.seedUsed);
        expect(got!.reseeds).toBe(expected.reseeds);
      });

      it(`lanterns ${tier} ${seed}`, () => {
        const expected = fixture.lanterns[tier]![seed]!;
        const got = withReseed(lanternsGenerate, tier, Number(seed));
        expect(got).not.toBeNull();
        expect(got!.board.n).toBe(expected.n);
        expect(got!.board.k).toBe(expected.k);
        expect(got!.board.lanterns).toEqual(expected.lanterns);
        expect(got!.board.sol).toEqual(expected.sol);
        expect(got!.board.grade.rounds).toBe(expected.grade.rounds);
        expect(got!.board.grade.t2).toBe(expected.grade.t2);
        expect(got!.board.grade.unk1).toBe(expected.grade.unk1);
        expect(got!.board.grade.bent).toBe(expected.grade.bent);
        expect(got!.board.grade.score).toBe(expected.grade.score);
        expect(got!.board.attempts).toBe(expected.attempts);
        expect(got!.seedUsed).toBe(expected.seedUsed);
      });

      it(`candles ${tier} ${seed}`, () => {
        const expected = fixture.candles[tier]![seed]!;
        const got = withReseed(candlesGenerate, tier, Number(seed));
        expect(got).not.toBeNull();
        expect(got!.board.hours).toBe(expected.hours);
        expect(got!.board.candles).toEqual(expected.candles);
        expect(got!.board.profile).toEqual(expected.profile);
        expect(got!.board.clues).toEqual(expected.clues);
        expect(got!.board.sol).toEqual(expected.sol);
        expect(got!.board.grade).toEqual(expected.grade);
        expect(got!.board.attempts).toBe(expected.attempts);
        expect(got!.seedUsed).toBe(expected.seedUsed);
      });
    }
  }
});
