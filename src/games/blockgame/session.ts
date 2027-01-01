import { applyEvents, earn, spend, type AccountState } from "../../hub/account";
import { creditFor, stampOpen } from "../../hub/credit";
import { applyDailyClear } from "../../hub/record";
import { emptyBlockSlot, type BlockSlot, type HubState } from "../../hub/state";
import {
  CONTINUE_COST,
  DAILY_TARGET,
  N,
  dailyCoinAward,
  dailyTier,
  Game,
  PIECES,
  SWAP_COST,
  comboMult,
  newDaily,
  newEndless,
  randomSeedHex,
  type GameState,
} from "./engine";
import names from "../../names.json";

export interface BlockRun extends GameState {
  date: string | null;
  runSeed: string | null;
  attempt: number;
  targetReached: boolean;
  scoreAtTarget: number | null;
  placementsAtTarget: number | null;
  credited: boolean;
  practice: boolean;
  keepGlowing: boolean;
  startedAt?: string;
  startHubDay?: string;
  startOffset?: number;
  spendIds: string[];
  /** Wax identity per cell, -1 when empty. Cosmetic only. */
  paint?: number[];
}

const EMPTY_PAINT = Array.from({ length: N * N }, () => -1);

function paintOf(run: BlockRun): number[] {
  return run.paint && run.paint.length === N * N ? run.paint.slice() : EMPTY_PAINT.slice();
}

function paintBoard(board: readonly number[], previous: readonly number[], placed?: { piece: number; row: number; col: number; cells: [number, number][] }): number[] {
  const next = EMPTY_PAINT.slice();
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const idx = r * N + c;
      if (((board[r]! >> c) & 1) === 1) next[idx] = previous[idx] ?? 0;
    }
  }
  if (placed) {
    for (const [dr, dc] of placed.cells) next[(placed.row + dr) * N + placed.col + dc] = placed.piece % 4;
  }
  return next;
}

export interface BlockBooks {
  account: AccountState;
  hub: HubState;
}

function slotOf(hub: HubState): BlockSlot {
  return hub.blockgame ? { ...emptyBlockSlot(), ...hub.blockgame } : emptyBlockSlot();
}

function writeSlot(hub: HubState, slot: BlockSlot): HubState {
  return { ...hub, blockgame: slot };
}

export function asRun(value: unknown): BlockRun | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<BlockRun>;
  if (!Array.isArray(row.board) || row.board.length !== 8) return null;
  if (row.mode !== "daily" && row.mode !== "endless") return null;
  if (!Array.isArray(row.tray) || !Array.isArray(row.deal)) return null;
  return row as BlockRun;
}

function fromGame(game: Game, extra: Omit<BlockRun, keyof GameState>): BlockRun {
  return { ...game.snapshot(), ...extra };
}

export function currentRun(hub: HubState, mode: "daily" | "endless"): BlockRun | null {
  const slot = slotOf(hub);
  return asRun(mode === "daily" ? slot.daily : slot.endless);
}

function store(books: BlockBooks, run: BlockRun): BlockBooks {
  const slot = slotOf(books.hub);
  const next = run.mode === "daily" ? { ...slot, daily: run } : { ...slot, endless: run };
  if (run.mode === "endless") {
    next.endlessBestScore = Math.max(next.endlessBestScore, run.score);
    next.endlessBestCombo = Math.max(next.endlessBestCombo, run.maxCombo);
    next.endlessBestLines = Math.max(next.endlessBestLines, run.linesTotal);
  } else {
    next.dailyBestScore = Math.max(next.dailyBestScore, run.score);
  }
  return { account: books.account, hub: writeSlot(books.hub, next) };
}

export function resumeOrBegin(books: BlockBooks, mode: "daily" | "endless", date: string): BlockBooks {
  const existing = currentRun(books.hub, mode);
  if (existing && (mode === "endless" || existing.date === date)) return books;
  return beginRun(books, mode, date);
}

export function beginRun(books: BlockBooks, mode: "daily" | "endless", date: string, seedHex?: string): BlockBooks {
  if (mode === "daily") {
    const game = newDaily(date);
    const stamp = stampOpen(date);
    const run = fromGame(game, {
      date,
      runSeed: null,
      attempt: 1,
      targetReached: false,
      scoreAtTarget: null,
      placementsAtTarget: null,
      credited: false,
      practice: false,
      keepGlowing: false,
      spendIds: [],
      paint: EMPTY_PAINT.slice(),
      ...stamp,
    });
    return store(books, run);
  }
  const slot = slotOf(books.hub);
  const runSeed = seedHex || randomSeedHex();
  const game = newEndless(runSeed);
  const run = fromGame(game, {
    date: null,
    runSeed,
    attempt: 1,
    targetReached: false,
    scoreAtTarget: null,
    placementsAtTarget: null,
    credited: false,
    practice: false,
    keepGlowing: false,
    spendIds: [],
    paint: EMPTY_PAINT.slice(),
  });
  return store(
    { account: books.account, hub: writeSlot(books.hub, { ...slot, endlessStarts: slot.endlessStarts + 1 }) },
    run,
  );
}

export function retryDaily(books: BlockBooks, date: string): BlockBooks {
  const previous = currentRun(books.hub, "daily");
  if (!previous || previous.date !== date) return books;
  if (!Game.fromState(previous).over()) return books;
  const game = newDaily(date);
  const run = fromGame(game, {
    date,
    runSeed: null,
    attempt: previous.attempt + 1,
    targetReached: false,
    scoreAtTarget: null,
    placementsAtTarget: null,
    credited: previous.credited,
    practice: false,
    keepGlowing: false,
    spendIds: [],
    paint: EMPTY_PAINT.slice(),
    startedAt: previous.startedAt,
    startHubDay: previous.startHubDay,
    startOffset: previous.startOffset,
  });
  return store(books, run);
}

function noteCombo(account: AccountState, combo: number, at: string): AccountState {
  if (combo <= 0) return account;
  return applyEvents(account, [{ metric: "blockgame.max_combo", amount: combo }], at);
}

export function playPlace(books: BlockBooks, mode: "daily" | "endless", slot: number, row: number, col: number, at: string, covered: ReadonlySet<string>): BlockBooks {
  const run = currentRun(books.hub, mode);
  if (!run) return books;
  const game = Game.fromState(run);
  if (game.over()) return books;
  const pieceIndex = game.tray[slot];
  const placed = game.place(slot, row, col);
  if (!placed || pieceIndex == null) return books;
  let next: BlockRun = {
    ...run,
    ...game.snapshot(),
    paint: paintBoard(game.board, paintOf(run), { piece: pieceIndex, row, col, cells: PIECES[pieceIndex]!.cells }),
  };
  let account = noteCombo(books.account, next.maxCombo, at);
  let hub = books.hub;
  if (mode === "daily" && next.score >= DAILY_TARGET && !next.targetReached) {
    next = {
      ...next,
      targetReached: true,
      scoreAtTarget: next.score,
      placementsAtTarget: next.placements,
    };
    const credit = next.practice ? null : creditFor({ date: next.date, startedAt: next.startedAt, startHubDay: next.startHubDay, startOffset: next.startOffset }, at);
    if (credit && !next.credited) {
      const cleared = applyDailyClear({ hub, account }, credit, "blockgame", at, covered);
      account = cleared.account;
      hub = cleared.hub;
      next = { ...next, credited: true };
      hub = noteBestTier(hub, credit, 1);
    } else if (!credit) {
      next = { ...next, practice: true };
    }
  }
  if (mode === "daily" && game.over()) {
    const settled = settleDaily({ account, hub }, next, at);
    account = settled.account;
    hub = settled.hub;
    next = settled.run;
  }
  return store({ account, hub }, next);
}

function noteBestTier(hub: HubState, day: string, tier: number): HubState {
  const slot = slotOf(hub);
  const prev = slot.dailyTierDay === day ? slot.dailyBestTier : 0;
  if (tier <= prev) return hub;
  return writeSlot(hub, { ...slot, dailyTierDay: day, dailyBestTier: tier });
}

function settleDaily(books: BlockBooks, run: BlockRun, at: string): BlockBooks & { run: BlockRun } {
  const tier = dailyTier(run.score);
  const credit = run.practice ? null : creditFor({ date: run.date, startedAt: run.startedAt, startHubDay: run.startHubDay, startOffset: run.startOffset }, at);
  if (!credit || tier < 1) return { ...books, run: { ...run, practice: run.credited ? run.practice : true } };
  const slot = slotOf(books.hub);
  const prev = slot.dailyTierDay === credit ? slot.dailyBestTier : 0;
  const already = books.hub.coinDay?.date === credit ? books.hub.coinDay.earned : 0;
  const pay = dailyCoinAward(prev, tier, true, already);
  const account = pay > 0 ? earn(books.account, pay, "daily-tier:blockgame", at) : books.account;
  let hub = books.hub;
  if (pay > 0 || already > 0) {
    hub = { ...hub, coinDay: { date: credit, earned: already + pay } };
  }
  hub = noteBestTier(hub, credit, Math.max(prev, tier, run.credited ? 1 : 0));
  return { account, hub, run: { ...run, credited: true, practice: false } };
}

export function keepGlowing(books: BlockBooks): BlockBooks {
  const run = currentRun(books.hub, "daily");
  if (!run?.targetReached) return books;
  return store(books, { ...run, keepGlowing: true });
}

export function playSwap(books: BlockBooks, slot: number, at: string, spendId: string): { books: BlockBooks; ok: boolean } {
  const run = currentRun(books.hub, "endless");
  if (!run || run.spendIds.includes(spendId)) return { books, ok: false };
  const game = Game.fromState(run);
  if (game.tray[slot] == null) return { books, ok: false };
  const paid = spend(books.account, SWAP_COST, "swap:blockgame", at);
  if (!paid.ok) return { books, ok: false };
  game.swap(slot);
  const next = store({ account: paid.account, hub: books.hub }, { ...run, ...game.snapshot(), spendIds: [...run.spendIds, spendId] });
  return { books: next, ok: true };
}

export function playContinue(books: BlockBooks, at: string, spendId: string): { books: BlockBooks; ok: boolean } {
  const run = currentRun(books.hub, "endless");
  if (!run || run.spendIds.includes(spendId) || run.continuesUsed >= 1) return { books, ok: false };
  const game = Game.fromState(run);
  if (!game.over()) return { books, ok: false };
  const paid = spend(books.account, CONTINUE_COST, "continue:blockgame", at);
  if (!paid.ok) return { books, ok: false };
  game.doContinue();
  const next = store({ account: paid.account, hub: books.hub }, { ...run, ...game.snapshot(), paint: paintBoard(game.board, paintOf(run)), spendIds: [...run.spendIds, spendId] });
  return { books: next, ok: true };
}

export function shareCard(run: BlockRun, dailyNumber: number): string {
  const name = names.blockgame;
  const best = comboMult(run.maxCombo).toFixed(1);
  if (run.mode === "endless") {
    return `${name} · Endless · ${run.score.toLocaleString("en-US")} · best combo ×${best}`;
  }
  const tier = dailyTier(run.score);
  const stage = tier === 3 ? "Blazing" : tier === 2 ? "Glowing" : tier === 1 ? "Kindled" : `${run.score} points`;
  const line = tier >= 1 ? `${stage} · ${run.score} points (Daily clear ${DAILY_TARGET})` : stage;
  return `${name} #${dailyNumber} · Daily\n${line}\nBest combo ×${best} · ${run.linesTotal} lines kindled\ncinderlamp.app/b`;
}
