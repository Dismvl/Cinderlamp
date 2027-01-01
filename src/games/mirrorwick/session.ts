import { applyEvents, spendFor, type AccountState } from "../../hub/account";
import { creditFor, stampOpen } from "../../hub/credit";
import { applyDailyClear } from "../../hub/record";
import type { HubState } from "../../hub/state";
import { generateDaily, generateStory, tutorial, type Level } from "./daily";
import { alive, colourProgress, move, won, type Boards } from "./rules";

export interface MwRun {
  mode: "daily" | "practice" | "story";
  date: string | null;
  tutorial: number;
  C: number;
  par: number | null;
  room: number[][];
  mirror: number[][];
  startRoom: number[][];
  startMirror: number[][];
  past: Boards[];
  moves: number;
  freeRewinds: number;
  /** Step-Back tokens. Missing on older saves, which means none. */
  tokens?: number;
  /** Lives. Missing on older saves, which means 4 so a board is not stranded. */
  lives?: number;
  /** True until the first stuck sheet is dismissed. */
  firstStuck?: boolean;
  nextLife?: string;
  added: boolean;
  won: boolean;
  credited: boolean;
  startedAt?: string;
  startHubDay?: string;
  startOffset?: number;
  practice?: boolean;
}

export interface MwBooks {
  account: AccountState;
  hub: HubState;
}

const FREE_REWINDS = 2;

export function asMw(value: unknown): MwRun | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<MwRun>;
  if (!Array.isArray(row.room) || !Array.isArray(row.mirror) || typeof row.C !== "number") return null;
  if (row.mode !== "daily" && row.mode !== "practice" && row.mode !== "story") return null;
  return row as MwRun;
}

export function currentMw(hub: HubState): MwRun | null {
  return asMw(hub.mirrorwick.run);
}

export function beginMw(books: MwBooks, mode: "daily" | "practice" | "story", date: string, tutorialIndex = 0): MwBooks {
  const level: Level = mode === "daily" ? generateDaily(date) : mode === "story" ? generateStory(Math.max(1, tutorialIndex)) : tutorial(tutorialIndex);
  const run = fromLevel(level, mode, date, tutorialIndex);
  return store(books, run);
}

export function pourMw(books: MwBooks, i: number, j: number, at: string, covered: ReadonlySet<string>): { books: MwBooks; legal: boolean } {
  const run = currentMw(books.hub);
  if (!run || run.won) return { books, legal: false };
  const next = move({ room: run.room, mirror: run.mirror }, i, j, run.C);
  if (!next) return { books, legal: false };
  let updated: MwRun = {
    ...run,
    room: next.room,
    mirror: next.mirror,
    past: [...run.past, { room: clone(run.room), mirror: clone(run.mirror) }],
    moves: run.moves + 1,
  };
  if (won(next, run.C)) {
    updated = { ...updated, won: true };
    return { books: finish(books, updated, at, covered), legal: true };
  }
  return { books: store(books, updated), legal: true };
}

export function rewindMw(books: MwBooks, at: string): { books: MwBooks; status: "free" | "paid" | "broke" | "none" } {
  const run = currentMw(books.hub);
  if (!run || run.past.length === 0) return { books, status: "none" };
  const step = pop(run);
  if (run.freeRewinds > 0) {
    return { books: store(books, { ...step, freeRewinds: run.freeRewinds - 1 }), status: "free" };
  }
  const tokens = run.tokens ?? 0;
  if (tokens > 0) {
    return { books: store(books, { ...step, tokens: tokens - 1 }), status: "free" };
  }
  const spent = spendFor(books.account, "rewind", "mirrorwick", at);
  if (!spent.ok) return { books, status: "broke" };
  return { books: store({ ...books, account: spent.account }, step), status: "paid" };
}

export function restartMw(books: MwBooks): MwBooks {
  const run = currentMw(books.hub);
  if (!run) return books;
  return store(books, {
    ...run,
    room: clone(run.startRoom),
    mirror: clone(run.startMirror),
    past: [],
    moves: 0,
    freeRewinds: FREE_REWINDS,
    added: false,
    won: false,
    credited: false,
  });
}

export function addVialMw(books: MwBooks, at: string): { books: MwBooks; status: "spent" | "pay" | "none" } {
  const run = currentMw(books.hub);
  if (!run || run.added || run.room.length >= 7) return { books, status: "none" };
  const spent = spendFor(books.account, "life", "mirrorwick", at);
  if (!spent.ok) return { books, status: "pay" };
  const next: MwRun = {
    ...run,
    room: [...run.room, []],
    mirror: [...run.mirror, []],
    added: true,
    won: false,
  };
  return { books: store({ ...books, account: spent.account }, next), status: "spent" };
}

export function isStuck(run: MwRun): boolean {
  if (run.won) return false;
  return !alive({ room: run.room, mirror: run.mirror }, run.C, 8_000);
}

function finish(books: MwBooks, run: MwRun, at: string, covered: ReadonlySet<string>): MwBooks {
  let account = books.account;
  let hub = books.hub;
  if (!run.credited) {
    account = applyEvents(account, [{ metric: "mirrorwick.levelSolved", amount: 1 }]);
    const storyCleared = run.mode === "story" ? Math.max(hub.mirrorwick.storyCleared, run.tutorial) : hub.mirrorwick.storyCleared;
    hub = { ...hub, mirrorwick: { ...hub.mirrorwick, solved: hub.mirrorwick.solved + 1, storyCleared } };
    if (run.mode === "daily" && run.date && !run.practice) {
      const credit = creditFor(run, at);
      if (credit) {
        const cleared = applyDailyClear({ hub, account }, credit, "mirrorwick", at, covered);
        hub = cleared.hub;
        account = cleared.account;
      } else {
        run = { ...run, practice: true };
      }
    }
  }
  return store({ account, hub }, { ...run, credited: true });
}

function pop(run: MwRun): MwRun {
  const past = run.past.slice();
  const prev = past.pop();
  if (!prev) return run;
  return { ...run, room: prev.room, mirror: prev.mirror, past, moves: Math.max(0, run.moves - 1), won: false };
}

function fromLevel(level: Level, mode: MwRun["mode"], date: string, tutorialIndex: number): MwRun {
  return {
    mode,
    date: mode === "daily" ? date : null,
    tutorial: tutorialIndex,
    C: level.C,
    par: level.par,
    room: clone(level.room),
    mirror: clone(level.mirror),
    startRoom: clone(level.room),
    startMirror: clone(level.mirror),
    past: [],
    moves: 0,
    freeRewinds: FREE_REWINDS,
    tokens: 0,
    lives: 5,
    firstStuck: true,
    added: false,
    won: false,
    credited: false,
    ...(mode === "daily" ? stampOpen(date) : {}),
  };
}

function store(books: MwBooks, run: MwRun): MwBooks {
  return { account: books.account, hub: { ...books.hub, mirrorwick: { ...books.hub.mirrorwick, run } } };
}

function clone(board: number[][]): number[][] {
  return board.map((vial) => vial.slice());
}

export function roomSorted(run: MwRun): { room: number; mirror: number; total: number } {
  const progress = colourProgress([run.room, run.mirror], run.C);
  return { room: progress.sorted[0] ?? 0, mirror: progress.sorted[1] ?? 0, total: progress.total };
}
