import { describe, expect, it } from "vitest";
import { emptyAccount } from "../src/hub/account";
import { emptyHub } from "../src/hub/state";
import { generateDaily, TUTORIALS } from "../src/games/mirrorwick/daily";
import { dealPair, fnv1a64 } from "../src/games/mirrorwick/rng";
import { explore, move, parseLevel, won, type Boards } from "../src/games/mirrorwick/rules";
import { addVialMw, beginMw, currentMw, pourMw, rewindMw } from "../src/games/mirrorwick/session";
import levelsRaw from "./fixtures/mirrorwick/agree_levels.txt?raw";
import expectedRaw from "./fixtures/mirrorwick/agree_python.txt?raw";

describe("mirrorwick deal", () => {
  it("matches the Rust splitmix deals", () => {
    const daily = dealPair(fnv1a64("mirrorwick-daily:2026-12-17"), 3, 1, 3);
    expect(daily.room.slice(0, 3)).toEqual([[1, 3, 2], [3, 1, 3], [1, 2, 2]]);
    expect(daily.mirror.slice(0, 3)).toEqual([[2, 1, 1], [3, 2, 3], [2, 1, 3]]);
    expect(daily.room[3]).toEqual([]);
    const level = dealPair(fnv1a64("mirrorwick-v1:1"), 3, 0, 4);
    expect(level.room).toEqual([[3, 3, 1, 1], [1, 2, 3, 3], [2, 2, 1, 2]]);
    expect(level.mirror).toEqual([[3, 1, 2, 2], [3, 1, 3, 1], [2, 3, 2, 1]]);
  });

  it("deals the same daily twice", () => {
    expect(generateDaily("2026-12-17")).toEqual(generateDaily("2026-12-17"));
  });
});

describe("mirrorwick solver", () => {
  it("matches the 76 reference levels", () => {
    const levels = levelsRaw.trim().split(/\n/);
    const expected = expectedRaw.trim().split(/\n/);
    expect(levels).toHaveLength(76);
    expect(expected).toHaveLength(76);
    levels.forEach((line, index) => {
      const level = parseLevel(line);
      const analysis = explore({ room: level.room, mirror: level.mirror }, level.C, 200_000);
      const [tag, opt, states, dead, wins, capped] = expected[index]!.split(" ");
      expect(tag, line).toBeTruthy();
      expect(analysis.capped, line).toBe(false);
      expect(capped, line).toBe("False");
      expect(analysis.opt, line).toBe(Number(opt));
      expect(analysis.states, line).toBe(Number(states));
      expect(analysis.dead, line).toBe(Number(dead));
      expect(analysis.wins, line).toBe(Number(wins));
    });
  }, 120_000);

  it("matches the tutorial graph and the fatal pour", () => {
    const expected = [
      [2, 4, 0, 2],
      [4, 617, 0, 49],
      [4, 24, 0, 6],
      [5, 29, 4, 4],
      [7, 71, 15, 4],
    ];
    TUTORIALS.forEach((line, index) => {
      const level = parseLevel(line);
      const analysis = explore({ room: level.room, mirror: level.mirror }, level.C);
      const [opt, states, dead, wins] = expected[index]!;
      expect(analysis.opt).toBe(opt);
      expect(analysis.states).toBe(states);
      expect(analysis.dead).toBe(dead);
      expect(analysis.wins).toBe(wins);
    });
    const fatal = parseLevel(TUTORIALS[4]);
    const dead = move({ room: fatal.room, mirror: fatal.mirror }, 0, 3, fatal.C);
    expect(dead).not.toBeNull();
    const stuck = explore(dead!, fatal.C);
    expect(stuck.opt).toBe(Number.POSITIVE_INFINITY);
    expect(stuck.wins).toBe(0);
    const rescued = explore({ room: [...dead!.room, []], mirror: [...dead!.mirror, []] }, fatal.C);
    expect(rescued.opt).toBe(7);
    expect(won({ room: fatal.room, mirror: fatal.mirror }, fatal.C)).toBe(false);
  });

  it("spends a free rewind, then credits, for a second one", () => {
    let books = beginMw({ account: emptyAccount(), hub: emptyHub() }, "practice", "2026-12-17", 4);
    const run = books.hub.mirrorwick.run as { room: number[][]; mirror: number[][]; C: number };
    const next = move({ room: run.room, mirror: run.mirror }, 0, 3, run.C);
    expect(next).not.toBeNull();
    books = pourMw(books, 0, 3, "t", new Set()).books;
    const first = rewindMw(books, "t");
    expect(first.status).toBe("free");
    books = pourMw(first.books, 0, 3, "t", new Set()).books;
    const second = rewindMw(books, "t");
    expect(second.status).toBe("free");
    const again = pourMw(second.books, 0, 3, "t", new Set()).books;
    const broke = rewindMw({ ...again, account: emptyAccount() }, "t");
    expect(broke.status).toBe("broke");
    const paid = rewindMw({ ...again, account: { ...again.account, coins: 150 } }, "t");
    expect(paid.status).toBe("paid");
    expect(paid.books.account.coins).toBe(0);
    const vial = addVialMw(paid.books, "t");
    expect(vial.status).toBe("pay");
    const bought = addVialMw({ ...paid.books, account: { ...paid.books.account, coins: 300 } }, "t");
    expect(bought.status).toBe("spent");
    const stored = bought.books.hub.mirrorwick.run as { room: number[][]; added: boolean };
    expect(stored.added).toBe(true);
    expect(stored.room.length).toBe(run.room.length + 1);
  });

  it("lights the hub once when a daily board is sorted", () => {
    const level = parseLevel(TUTORIALS[0]);
    const steps = pathToWin({ room: level.room, mirror: level.mirror }, level.C);
    expect(steps).toHaveLength(2);
    let books = beginMw({ account: emptyAccount(), hub: emptyHub() }, "daily", "2026-12-17");
    const started = currentMw(books.hub);
    expect(started).not.toBeNull();
    books = {
      account: books.account,
      hub: {
        ...books.hub,
        mirrorwick: {
          ...books.hub.mirrorwick,
          run: {
            ...started!,
            C: level.C,
            room: level.room.map((vial) => vial.slice()),
            mirror: level.mirror.map((vial) => vial.slice()),
            startRoom: level.room.map((vial) => vial.slice()),
            startMirror: level.mirror.map((vial) => vial.slice()),
            past: [],
            moves: 0,
            won: false,
            credited: false,
          },
        },
      },
    };
    for (const [from, to] of steps) {
      const next = pourMw(books, from, to, "2026-12-17T12:00:00.000Z", new Set());
      expect(next.legal).toBe(true);
      books = next.books;
    }
    expect(currentMw(books.hub)?.won).toBe(true);
    expect(books.hub.cleared["2026-12-17"]).toEqual(["mirrorwick"]);
    expect(books.hub.mirrorwick.solved).toBe(1);
    expect(books.account.coins).toBe(10 + 25 + 25);
    expect(books.account.achievements["mw_first_reflection"]?.status).toBe("claimed");
    const again = pourMw(books, steps[0]![0], steps[0]![1], "2026-12-17T12:00:00.000Z", new Set());
    expect(again.legal).toBe(false);
    expect(again.books.account.coins).toBe(10 + 25 + 25);
    expect(again.books.hub.mirrorwick.solved).toBe(1);
  });
});

function pathToWin(start: Boards, capacity: number): Array<[number, number]> {
  const key = (boards: Boards) => JSON.stringify(boards);
  const queue = [start];
  const prev = new Map<string, { from: string; move: [number, number] }>();
  prev.set(key(start), { from: "", move: [0, 0] });
  while (queue.length) {
    const current = queue.shift()!;
    if (won(current, capacity)) {
      const steps: Array<[number, number]> = [];
      let cursor = key(current);
      while (prev.get(cursor)?.from) {
        const step = prev.get(cursor)!;
        steps.push(step.move);
        cursor = step.from;
      }
      return steps.reverse();
    }
    for (let i = 0; i < current.room.length; i++) {
      for (let j = 0; j < current.room.length; j++) {
        const next = move(current, i, j, capacity);
        if (!next || prev.has(key(next))) continue;
        prev.set(key(next), { from: key(current), move: [i, j] });
        queue.push(next);
      }
    }
  }
  return [];
}
