import { spendFor, type AccountState } from "../../hub/account";
import { creditFor, stampOpen } from "../../hub/credit";
import { applyDailyClear } from "../../hub/record";
import type { HubState } from "../../hub/state";
import { packedDaily, packedJourney, type PackedBoard } from "./content";
import { uniform } from "../../core/xoshiro";
import { adjacent, endlessBoard, layoutByKey, rngFor, winningMove, type Card, type Layout } from "./generate";

export interface SpBooks {
  account: AccountState;
  hub: HubState;
}

export type SpAction = { kind: "play" | "wild"; id: number } | { kind: "draw" };

interface Snapshot {
  removed: number[];
  drawn: number;
  topRank: number;
  topSuit: number;
  streak: number;
  maxStreak: number;
  gauge: number;
  wild: boolean;
  armed: boolean;
  score: number;
  won: boolean;
  over: boolean;
  starsLeft: number | null;
  seals: number;
}

export interface SpRun {
  mode: "daily" | "journey" | "endless";
  date: string | null;
  level: number | null;
  contentId: string;
  layout: string;
  tableau: Card[];
  stock: Card[];
  par: number;
  removed: number[];
  drawn: number;
  topRank: number;
  topSuit: number;
  streak: number;
  maxStreak: number;
  gauge: number;
  wild: boolean;
  armed: boolean;
  undosUsed: number;
  hintsUsed: number;
  wildsUsed: number;
  undo: Snapshot | null;
  won: boolean;
  over: boolean;
  credited: boolean;
  attempt: number;
  seals: number;
  starsLeft: number | null;
  score: number;
  runSeed: string | null;
  boardK: number;
  pulse: number | "stock" | null;
  rescues: number;
  startedAt?: string;
  startHubDay?: string;
  startOffset?: number;
  practice?: boolean;
  streakPar?: number;
}

export function asRun(value: unknown): SpRun | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<SpRun>;
  if (!Array.isArray(row.tableau) || !Array.isArray(row.stock) || !Array.isArray(row.removed)) return null;
  if (row.mode !== "daily" && row.mode !== "journey" && row.mode !== "endless") return null;
  if (typeof row.layout !== "string" || typeof row.drawn !== "number") return null;
  if (typeof row.rescues !== "number") row.rescues = 0;
  return row as SpRun;
}

export function currentRun(hub: HubState, mode: SpRun["mode"]): SpRun | null {
  return asRun(hub.starpeaks[mode]);
}

export function resumeOrBegin(books: SpBooks, mode: SpRun["mode"], date: string): SpBooks {
  const existing = currentRun(books.hub, mode);
  if (existing && (mode !== "daily" || existing.date === date)) return books;
  return beginStarpeaks(books, mode, date);
}

export function beginStarpeaks(books: SpBooks, mode: SpRun["mode"], date: string, seedHex?: string): SpBooks {
  if (mode === "daily") {
    const packed = packedDaily(date);
    if (!packed) return books;
    return store(books, fromBoard(packed, "daily", date, null));
  }
  if (mode === "journey") {
    const level = books.hub.starpeaks.journeyLevel;
    const packed = packedJourney(level) ?? packedJourney(120);
    if (!packed) return books;
    return store(books, fromBoard(packed, "journey", null, packed.level ?? level));
  }
  const seed = seedHex ?? randomSeed();
  const dealt = endlessBoard(seed, 0, 18);
  return store(books, fromGenerated(dealt.key, dealt.deal.tableau, dealt.deal.stock, dealt.deal.par_left ?? 0, "endless", null, null, seed, 0));
}

export function playStarpeaks(
  books: SpBooks,
  mode: SpRun["mode"],
  action: SpAction,
  at: string,
  covered: ReadonlySet<string>,
): { books: SpBooks; status: "ok" | "illegal" } {
  const run = currentRun(books.hub, mode);
  if (!run || run.over || run.won) return { books, status: "illegal" };
  const layout = layoutByKey(run.layout);
  const next = apply(run, layout, action);
  if (!next) return { books, status: "illegal" };
  return { books: settle(books, next, at, covered), status: "ok" };
}

export function armStarpeaks(books: SpBooks, mode: SpRun["mode"]): SpBooks {
  const run = currentRun(books.hub, mode);
  if (!run || !run.wild || run.over) return books;
  return store(books, { ...run, armed: !run.armed, pulse: null });
}

export function hintStarpeaks(books: SpBooks, mode: SpRun["mode"], at: string): { books: SpBooks; status: "free" | "paid" | "broke" | "none" } {
  const run = currentRun(books.hub, mode);
  if (!run || run.over || run.won) return { books, status: "none" };
  const member = books.account.isAllAccessMember;
  const free = run.hintsUsed < 1;
  let account = books.account;
  let status: "free" | "paid" | "broke" = "free";
  if (!free && !member) {
    const spent = spendFor(account, "hint", "starpeaks", at);
    if (!spent.ok) return { books, status: "broke" };
    account = spent.account;
    status = "paid";
  }
  const layout = layoutByKey(run.layout);
  const move = winningMove(layout, run.tableau, run.stock, run.removed, run.drawn, run.topRank);
  const pulse = move?.kind === "play" ? move.id : move ? "stock" : hintTarget(run, layout);
  return { books: store({ ...books, account }, { ...run, hintsUsed: run.hintsUsed + 1, pulse, armed: false }), status };
}

export function continueEndless(books: SpBooks): SpBooks {
  const run = currentRun(books.hub, "endless");
  if (!run?.won || !run.runSeed) return books;
  const left = run.stock.length - run.drawn;
  const dealt = endlessBoard(run.runSeed, run.boardK + 1, Math.min(52, left + 10));
  const next = fromGenerated(
    dealt.key,
    dealt.deal.tableau,
    dealt.deal.stock,
    dealt.deal.par_left ?? 0,
    "endless",
    null,
    null,
    run.runSeed,
    run.boardK + 1,
  );
  return store(books, {
    ...next,
    streak: run.streak,
    maxStreak: run.maxStreak,
    wild: run.wild,
    gauge: run.wild ? 0 : run.gauge,
    score: run.score,
    wildsUsed: run.wildsUsed,
  });
}

export function rescueStarpeaks(books: SpBooks, mode: SpRun["mode"], at: string): { books: SpBooks; status: "paid" | "broke" | "none" } {
  if (mode === "daily") return { books, status: "none" };
  const run = currentRun(books.hub, mode);
  if (!run || run.won) return { books, status: "none" };
  const extra = rescueCards(run);
  if (extra.length === 0) return { books, status: "none" };
  const spent = spendFor(books.account, "life", "starpeaks", at);
  if (!spent.ok) return { books, status: "broke" };
  return {
    books: store({ ...books, account: spent.account }, {
      ...run,
      stock: run.stock.concat(extra),
      rescues: run.rescues + 1,
      over: false,
      pulse: null,
    }),
    status: "paid",
  };
}

export function undoStarpeaks(books: SpBooks, mode: SpRun["mode"], at: string): { books: SpBooks; status: "free" | "paid" | "broke" | "none" } {
  const run = currentRun(books.hub, mode);
  if (!run || !run.undo || run.over) return { books, status: "none" };
  const perk = books.account.isAllAccessMember || books.account.perks.includes("no-ads:starpeaks");
  const cap = mode === "daily" ? 1 : perk ? 3 : 1;
  if (run.undosUsed >= cap) return { books, status: "none" };
  let account = books.account;
  let status: "free" | "paid" | "broke" = "free";
  if (mode !== "daily" && run.undosUsed >= 1 && !perk) {
    const spent = spendFor(account, "rewind", "starpeaks", at);
    if (!spent.ok) return { books, status: "broke" };
    account = spent.account;
    status = "paid";
  }
  const restored: SpRun = {
    ...run,
    ...run.undo,
    removed: run.undo.removed.slice(),
    undo: null,
    undosUsed: run.undosUsed + 1,
    pulse: null,
    armed: false,
    credited: run.credited,
  };
  return { books: store({ ...books, account }, restored), status };
}

export function retryStarpeaks(books: SpBooks, mode: SpRun["mode"], date: string): SpBooks {
  const existing = currentRun(books.hub, mode);
  const attempt = (existing?.attempt ?? 1) + 1;
  const begun = beginStarpeaks(books, mode, date, existing?.runSeed ?? undefined);
  const run = currentRun(begun.hub, mode);
  if (!run) return begun;
  return store(begun, { ...run, attempt });
}

export function uncovered(run: SpRun, layout = layoutByKey(run.layout)): number[] {
  const gone = new Set(run.removed);
  return layout.cards.filter((card) => !gone.has(card.id) && card.blockers.every((blocker) => gone.has(blocker))).map((card) => card.id);
}

export function legalPlays(run: SpRun, layout = layoutByKey(run.layout)): number[] {
  return uncovered(run, layout).filter((id) => adjacent(run.tableau[id]![0], run.topRank));
}

function apply(run: SpRun, layout: Layout, action: SpAction): SpRun | null {
  const gone = new Set(run.removed);
  const open = uncovered(run, layout);
  if (action.kind === "draw") {
    if (run.drawn >= run.stock.length) return null;
    const card = run.stock[run.drawn]!;
    return finishAction(run, {
      drawn: run.drawn + 1,
      topRank: card[0],
      topSuit: card[1],
      streak: 0,
      gauge: 0,
      armed: false,
    });
  }
  if (!open.includes(action.id)) return null;
  const card = run.tableau[action.id]!;
  if (action.kind === "wild") {
    if (!run.wild || !run.armed) return null;
    gone.add(action.id);
    return finishAction(run, {
      removed: [...gone],
      topRank: card[0],
      topSuit: card[1],
      streak: run.streak + 1,
      maxStreak: Math.max(run.maxStreak, run.streak + 1),
      gauge: 0,
      wild: false,
      armed: false,
      wildsUsed: run.wildsUsed + 1,
      score: run.score + 10 * Math.min(run.streak + 1, 10),
    });
  }
  if (!adjacent(card[0], run.topRank)) return null;
  gone.add(action.id);
  let gauge = run.gauge;
  let wild = run.wild;
  if (!wild) {
    gauge += 1;
    if (gauge >= 5) {
      wild = true;
      gauge = 0;
    }
  }
  return finishAction(run, {
    removed: [...gone],
    topRank: card[0],
    topSuit: card[1],
    streak: run.streak + 1,
    maxStreak: Math.max(run.maxStreak, run.streak + 1),
    gauge,
    wild,
    armed: false,
    score: run.score + 10 * Math.min(run.streak + 1, 10),
  });
}

function finishAction(run: SpRun, patch: Partial<SpRun>): SpRun {
  const snapshot: Snapshot = {
    removed: run.removed.slice(),
    drawn: run.drawn,
    topRank: run.topRank,
    topSuit: run.topSuit,
    streak: run.streak,
    maxStreak: run.maxStreak,
    gauge: run.gauge,
    wild: run.wild,
    armed: run.armed,
    score: run.score,
    won: run.won,
    over: run.over,
    starsLeft: run.starsLeft,
    seals: run.seals,
  };
  return { ...run, ...patch, undo: snapshot, pulse: null };
}

function settle(books: SpBooks, run: SpRun, at: string, covered: ReadonlySet<string>): SpBooks {
  const layout = layoutByKey(run.layout);
  const cleared = run.removed.length >= layout.n;
  let next = run;
  let account = books.account;
  let hub = books.hub;
  if (cleared) {
    const stars = run.stock.length - run.drawn;
    const within = stars >= run.par;
    const streakOk = run.streakPar == null || run.maxStreak >= run.streakPar;
    const clean = within && run.undosUsed === 0 && run.hintsUsed === 0 && run.attempt === 1 && (run.mode !== "daily" || streakOk);
    next = { ...run, won: true, starsLeft: stars, seals: clean ? 3 : within ? 2 : 1, score: run.score + 100 };
    if (run.mode === "daily" && !run.credited && run.date && !run.practice) {
      const credit = creditFor(run, at);
      if (!credit) {
        next = { ...next, practice: true };
      } else {
        const clearedBooks = applyDailyClear({ hub, account }, credit, "starpeaks", at, covered);
        account = clearedBooks.account;
        hub = clearedBooks.hub;
        next = { ...next, credited: true };
      }
    }
    if (run.mode === "journey" && run.level) {
      hub = { ...hub, starpeaks: { ...hub.starpeaks, journeyLevel: Math.min(120, run.level + 1) } };
    }
    if (run.mode === "endless") hub = { ...hub, starpeaks: { ...hub.starpeaks, best: Math.max(hub.starpeaks.best, next.score) } };
  } else if (run.drawn >= run.stock.length && !run.wild && legalPlays(run, layout).length === 0) {
    next = { ...run, over: true, won: false };
  }
  return store({ account, hub }, next);
}

function hintTarget(run: SpRun, layout: Layout): number | "stock" {
  const legal = legalPlays(run, layout);
  if (legal.length) return legal[0]!;
  if (run.drawn < run.stock.length) return "stock";
  return "stock";
}

function fromBoard(board: PackedBoard, mode: SpRun["mode"], date: string | null, level: number | null): SpRun {
  return { ...fromGenerated(board.layout, board.tableau, board.stock, board.par_left, mode, date, level, null, 0, board.id), streakPar: board.streak_par };
}

function fromGenerated(
  layout: string,
  tableau: Card[],
  stock: Card[],
  par: number,
  mode: SpRun["mode"],
  date: string | null,
  level: number | null,
  runSeed: string | null,
  boardK: number,
  contentId = `${mode}-${date ?? level ?? boardK}`,
): SpRun {
  const opening = stock[0] ?? [1, 0];
  return {
    mode,
    date,
    level,
    contentId,
    layout,
    tableau,
    stock,
    par,
    removed: [],
    drawn: 1,
    topRank: opening[0],
    topSuit: opening[1],
    streak: 0,
    maxStreak: 0,
    gauge: 0,
    wild: false,
    armed: false,
    undosUsed: 0,
    hintsUsed: 0,
    wildsUsed: 0,
    undo: null,
    won: false,
    over: false,
    credited: false,
    attempt: 1,
    seals: 0,
    starsLeft: null,
    score: 0,
    runSeed,
    boardK,
    pulse: null,
  rescues: 0,
  ...(date ? stampOpen(date) : {}),
};
}

function rescueCards(run: SpRun): Card[] {
  const used = new Set<number>();
  for (const card of [...run.tableau, ...run.stock]) used.add(card[0] * 4 + card[1]);
  const free: Card[] = [];
  for (let rank = 1; rank <= 13; rank++) {
    for (let suit = 0; suit < 4; suit++) {
      if (!used.has(rank * 4 + suit)) free.push([rank, suit]);
    }
  }
  const cap = 52 - layoutByKey(run.layout).n;
  const room = Math.max(0, cap - run.stock.length);
  if (room === 0 || free.length === 0) return [];
  const seed = run.runSeed ?? run.date ?? `journey-${run.level ?? 0}`;
  const rng = rngFor(`${seed}|rescue|${run.rescues}`);
  const pool = free.slice();
  const picked: Card[] = [];
  while (picked.length < Math.min(3, room) && pool.length > 0) {
    picked.push(pool.splice(uniform(rng, pool.length), 1)[0]!);
  }
  return picked;
}

function store(books: SpBooks, run: SpRun): SpBooks {
  const starpeaks = { ...books.hub.starpeaks, [run.mode]: run };
  if (run.mode === "endless") starpeaks.best = Math.max(starpeaks.best, run.score);
  return { account: books.account, hub: { ...books.hub, starpeaks } };
}

function randomSeed(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
