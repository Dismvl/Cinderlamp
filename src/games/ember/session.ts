import { localSeed, type Weekday } from "../../core/time";
import { applyEvents, spendFor, type AccountState } from "../../hub/account";
import { applyDailyClear } from "../../hub/record";
import type { HubState } from "../../hub/state";
import { EMBER, dailyTarget } from "./config";
import { asRun, moveEmber, startEmber, undoEmber, type Dir, type EmberRun } from "./engine";

export interface EmberBooks {
  account: AccountState;
  hub: HubState;
}

export function emberSeed(date: string): number {
  return localSeed("ember", date);
}

export function currentRun(hub: HubState, mode: "daily" | "endless"): EmberRun | null {
  return asRun(mode === "daily" ? hub.ember.daily : hub.ember.endless);
}

export function beginRun(books: EmberBooks, mode: "daily" | "endless", date: string, weekday: Weekday, seed = mode === "daily" ? emberSeed(date) : (Date.now() >>> 0) || 1): EmberBooks {
  const run = startEmber({
    mode,
    seed,
    date: mode === "daily" ? date : null,
    target: mode === "daily" ? dailyTarget(weekday) : null,
  });
  return store(books, run);
}

export function resumeOrBegin(books: EmberBooks, mode: "daily" | "endless", date: string, weekday: Weekday): EmberBooks {
  const existing = currentRun(books.hub, mode);
  if (existing && !existing.over && (mode === "endless" || existing.date === date)) return books;
  if (existing && existing.over && (mode === "endless" || existing.date === date)) return books;
  return beginRun(books, mode, date, weekday);
}

export function playDir(books: EmberBooks, mode: "daily" | "endless", dir: Dir, at: string, covered: ReadonlySet<string>): EmberBooks {
  const run = currentRun(books.hub, mode);
  if (!run || run.over) return books;
  const next = moveEmber(run, dir);
  if (next === run) return books;
  return settle(books, next, at, covered);
}

export function playUndo(books: EmberBooks, mode: "daily" | "endless", at: string): { books: EmberBooks; status: "free" | "paid" | "broke" | "none" } {
  const run = currentRun(books.hub, mode);
  if (!run?.undo) return { books, status: "none" };
  if (run.undosUsed < EMBER.freeUndos) {
    return { books: store(books, undoEmber(run)), status: "free" };
  }
  const spent = spendFor(books.account, "rewind", "ember", at);
  if (!spent.ok) return { books, status: "broke" };
  return { books: store({ ...books, account: spent.account }, undoEmber(run)), status: "paid" };
}

function settle(books: EmberBooks, run: EmberRun, at: string, covered: ReadonlySet<string>): EmberBooks {
  const gained = run.tiles.filter((tile) => tile.merged).length;
  let account = books.account;
  if (gained) account = applyEvents(account, [{ metric: "ember.merge", amount: gained }]);
  const previous = currentRun(books.hub, run.mode);
  if (previous && run.maxTile > previous.maxTile) {
    account = applyEvents(account, [{ metric: "ember.tileReached", amount: run.maxTile }]);
  }
  let hub: HubState = {
    ...books.hub,
    ember: { ...books.hub.ember, best: Math.max(books.hub.ember.best, run.score) },
  };
  let next = run;
  if (run.won && !run.credited && run.date) {
    const already = (hub.cleared[run.date] ?? []).includes("ember");
    if (!already) {
      const cleared = applyDailyClear({ hub, account }, run.date, "ember", at, covered);
      hub = cleared.hub;
      account = cleared.account;
      if (run.pure) {
        account = applyEvents(account, [{ metric: "ember.pureRun", amount: 1 }]);
        hub = { ...hub, ember: { ...hub.ember, pureClears: hub.ember.pureClears + 1 } };
      }
    }
    next = { ...run, credited: true };
  }
  return store({ account, hub }, next);
}

function store(books: EmberBooks, run: EmberRun): EmberBooks {
  const ember = { ...books.hub.ember, best: Math.max(books.hub.ember.best, run.score) };
  if (run.mode === "daily") ember.daily = run;
  else ember.endless = run;
  return { account: books.account, hub: { ...books.hub, ember } };
}
