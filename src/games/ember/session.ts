import { applyEvents, spendFor, type AccountState } from "../../hub/account";
import { creditFor, stampOpen } from "../../hub/credit";
import { applyDailyClear } from "../../hub/record";
import type { HubState } from "../../hub/state";
import { EMBER } from "./config";
import {
  canMove,
  maxTile,
  moveFloor,
  moveGame,
  newDaily,
  newEndless,
  parMoves,
  randomSeedHex,
  sealCount,
  targetValue,
  undoGame,
  type Dir,
  type EmberGame,
} from "./engine";

export interface EmberRun extends EmberGame {
  mode: "daily" | "endless";
  date: string | null;
  runSeed: string | null;
  target: number | null;
  par: number | null;
  attempt: number;
  won: boolean;
  over: boolean;
  pure: boolean;
  credited: boolean;
  clearMoves: number | null;
  clearUndos: number;
  seals: number;
  afterglow: boolean;
  afterglowMax: number;
  startedAt?: string;
  startHubDay?: string;
  startOffset?: number;
  practice?: boolean;
}

export interface EmberBooks {
  account: AccountState;
  hub: HubState;
}

export function asRun(value: unknown): EmberRun | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<EmberRun>;
  if (!Array.isArray(row.board) || row.board.length !== 16) return null;
  if (row.mode !== "daily" && row.mode !== "endless") return null;
  if (!Array.isArray(row.cell) || !Array.isArray(row.value)) return null;
  return row as EmberRun;
}

export function currentRun(hub: HubState, mode: EmberRun["mode"]): EmberRun | null {
  return asRun(mode === "daily" ? hub.ember.daily : hub.ember.endless);
}

export function resumeOrBegin(books: EmberBooks, mode: EmberRun["mode"], date: string): EmberBooks {
  const existing = currentRun(books.hub, mode);
  if (existing && (mode === "endless" || existing.date === date)) return books;
  return beginRun(books, mode, date);
}

export function beginRun(books: EmberBooks, mode: EmberRun["mode"], date: string, seedHex?: string): EmberBooks {
  if (mode === "daily") {
    const game = newDaily(date);
    const run: EmberRun = {
      ...game,
      mode,
      date,
      runSeed: null,
      target: targetValue(date),
      par: parMoves(date),
      attempt: 1,
      won: false,
      over: !canMove(game.board),
      pure: true,
      credited: false,
      clearMoves: null,
      clearUndos: 0,
      seals: 0,
      afterglow: false,
      afterglowMax: maxTile(game.board),
      ...stampOpen(date),
    };
    return store(books, run);
  }
  const runSeed = seedHex || randomSeedHex();
  const game = newEndless(runSeed);
  const run: EmberRun = {
    ...game,
    mode,
    date: null,
    runSeed,
    target: null,
    par: null,
    attempt: 1,
    won: false,
    over: !canMove(game.board),
    pure: true,
    credited: false,
    clearMoves: null,
    clearUndos: 0,
    seals: 0,
    afterglow: false,
    afterglowMax: maxTile(game.board),
  };
  return store(books, run);
}

export function playDir(
  books: EmberBooks,
  mode: EmberRun["mode"],
  direction: Dir,
  at: string,
  covered: ReadonlySet<string>,
): EmberBooks {
  const run = currentRun(books.hub, mode);
  if (!run || run.over) return books;
  const moved = moveGame(run, direction);
  if (!moved.moved) return books;
  let next: EmberRun = {
    ...run,
    ...moved.game,
    pure: run.won ? run.pure : run.undosUsed === 0,
    won: run.won,
    credited: run.credited,
    clearMoves: run.clearMoves,
    clearUndos: run.clearUndos,
    seals: run.seals,
    over: !canMove(moved.game.board),
    afterglowMax: Math.max(run.afterglowMax, maxTile(moved.game.board)),
  };
  let account = books.account;
  const tile = maxTile(next.board);
  const events = [];
  if (tile > maxTile(run.board)) {
    events.push({ metric: "ember2048.highest_tile", amount: tile });
    if (mode === "endless") events.push({ metric: "ember2048.endless_highest_tile", amount: tile });
  }
  if (events.length) account = applyEvents(account, events, at);
  if (mode === "daily" && next.target && tile >= next.target && !next.won) {
    next = lockClear(next);
    if (next.practice) return store({ account, hub: books.hub }, next);
    const credit = creditFor(next, at);
    if (!next.credited && credit) {
      const cleared = applyDailyClear({ hub: books.hub, account }, credit, "ember", at, covered);
      const hub = next.pure
        ? { ...cleared.hub, ember: { ...cleared.hub.ember, pureClears: cleared.hub.ember.pureClears + 1 } }
        : cleared.hub;
      return store({ account: cleared.account, hub }, { ...next, credited: true });
    }
    if (!credit) next = { ...next, practice: true };
  }
  const hub = next.practice ? books.hub : bestHub(books.hub, next);
  return store({ account, hub }, next);
}

export function playUndo(books: EmberBooks, mode: EmberRun["mode"], at: string): { books: EmberBooks; status: "free" | "paid" | "broke" | "none" } {
  const run = currentRun(books.hub, mode);
  if (!run || !run.undo) return { books, status: "none" };
  const perk = books.account.isAllAccessMember || books.account.perks.includes("no-ads:ember");
  const freeCap = mode === "daily" ? EMBER.dailyFreeUndos : EMBER.endlessFreeUndos;
  const max = mode === "daily" ? freeCap : freeCap + EMBER.endlessPaidUndo;
  if (run.undosUsed >= max) return { books, status: "none" };
  let account = books.account;
  let status: "free" | "paid" | "broke" = "free";
  if (mode === "endless" && run.undosUsed >= freeCap && !perk) {
    const spent = spendFor(account, "rewind", "ember", at);
    if (!spent.ok) return { books, status: "broke" };
    account = spent.account;
    status = "paid";
  }
  const undone = undoGame(run);
  if (!undone.ok) return { books, status: "none" };
  const next: EmberRun = {
    ...run,
    ...undone.game,
    pure: run.won ? run.pure : false,
    over: !canMove(undone.game.board),
    won: run.won,
    credited: run.credited,
    clearMoves: run.clearMoves,
    seals: run.seals,
  };
  return { books: store({ ...books, account }, next), status };
}

/** Replay today's daily board. Practice never credits, and it leaves streak and Coins unchanged. */
export function practiceDaily(books: EmberBooks, date: string): EmberBooks {
  const game = newDaily(date);
  const run: EmberRun = {
    ...game,
    mode: "daily",
    date,
    runSeed: null,
    target: targetValue(date),
    par: parMoves(date),
    attempt: 1,
    won: false,
    over: !canMove(game.board),
    pure: true,
    credited: false,
    clearMoves: null,
    clearUndos: 0,
    seals: 0,
    afterglow: false,
    afterglowMax: maxTile(game.board),
    practice: true,
    ...stampOpen(date),
  };
  return store(books, run);
}

export function keepGlowing(books: EmberBooks, mode: EmberRun["mode"]): EmberBooks {
  const run = currentRun(books.hub, mode);
  if (!run) return books;
  return store(books, { ...run, afterglow: true });
}

function lockClear(run: EmberRun): EmberRun {
  const seals = sealCount(run.moves, run.par, run.undosUsed, run.attempt);
  return {
    ...run,
    won: true,
    pure: run.undosUsed === 0,
    clearMoves: run.moves,
    clearUndos: run.undosUsed,
    seals,
  };
}

function bestHub(hub: HubState, run: EmberRun): HubState {
  if (run.mode !== "endless") return hub;
  return { ...hub, ember: { ...hub.ember, best: Math.max(hub.ember.best, run.score) } };
}

function store(books: EmberBooks, run: EmberRun): EmberBooks {
  const ember = { ...books.hub.ember, [run.mode]: run };
  if (run.mode === "endless") ember.best = Math.max(ember.best, run.score);
  return { account: books.account, hub: { ...books.hub, ember } };
}

export function floorOf(date: string): number {
  return moveFloor(date);
}
