import { applyEvents, spend, spendFor, type AccountState } from "../../hub/account";
import { creditFor, stampOpen } from "../../hub/credit";
import { applyDailyClear } from "../../hub/record";
import type { HubState } from "../../hub/state";
import { almanacNumber, dayForDate, type AlmanacDay } from "./content";
import {
  backspace,
  coinReveal,
  firstLetter,
  freshClue,
  liftBlank,
  lightStones,
  markRevealed,
  placeLetter,
  placeStone,
  sealsFor,
  submit,
  type CluePlay,
  type Pip,
} from "./rules";

export interface AlmanacRun {
  date: string;
  n: number;
  dayIndex: number;
  theme: string;
  category: string;
  clueIndex: number;
  clues: CluePlay[];
  hintsFreeLeft: number;
  hintsPaid: number;
  hintsAdUsed: number;
  finished: boolean;
  credited: boolean;
  seals: number;
  solved: number;
  wrongGuesses: number;
  startedAt?: string;
  startHubDay?: string;
  startOffset?: number;
  practice?: boolean;
}

export interface AlmanacBooks {
  account: AccountState;
  hub: HubState;
}

const FREE_HINTS = 1;
const PAID_HINTS = 2;

export function asAlmanac(value: unknown): AlmanacRun | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<AlmanacRun>;
  if (typeof row.date !== "string" || !Array.isArray(row.clues) || typeof row.clueIndex !== "number") return null;
  return row as AlmanacRun;
}

export function currentAlmanac(hub: HubState): AlmanacRun | null {
  return asAlmanac(hub.almanac.daily);
}

export function resumeOrBegin(books: AlmanacBooks, date: string): AlmanacBooks {
  const existing = currentAlmanac(books.hub);
  if (existing && existing.date === date) return books;
  return beginAlmanac(books, date);
}

export function beginAlmanac(books: AlmanacBooks, date: string): AlmanacBooks {
  const day = dayForDate(date);
  const run: AlmanacRun = {
    date,
    n: almanacNumber(date),
    dayIndex: day.day_index,
    theme: day.theme_title,
    category: day.category,
    clueIndex: 0,
    clues: day.clues.map((clue) => freshClue(clue.answer.length)),
    hintsFreeLeft: FREE_HINTS,
    hintsPaid: 0,
    hintsAdUsed: 0,
    finished: false,
    credited: false,
    seals: 0,
    solved: 0,
    wrongGuesses: 0,
    ...stampOpen(date),
  };
  return store(books, run);
}

export function placeAlmanac(books: AlmanacBooks, socket: number): AlmanacBooks {
  return edit(books, (clue, day, index) => placeStone(clue, day.clues[index]!.letter_bank, socket));
}

export function liftAlmanac(books: AlmanacBooks, index: number): AlmanacBooks {
  return edit(books, (clue) => liftBlank(clue, index));
}

export function backspaceAlmanac(books: AlmanacBooks): AlmanacBooks {
  return edit(books, (clue) => backspace(clue));
}

export function typeAlmanac(books: AlmanacBooks, letter: string): { books: AlmanacBooks; placed: boolean } {
  const run = currentAlmanac(books.hub);
  if (!run || run.finished) return { books, placed: false };
  const day = dayForDate(run.date);
  const clue = run.clues[run.clueIndex]!;
  const next = placeLetter(clue, day.clues[run.clueIndex]!.letter_bank, letter.toUpperCase());
  if (!next) return { books, placed: false };
  const clues = run.clues.slice();
  clues[run.clueIndex] = next;
  return { books: store(books, { ...run, clues }), placed: true };
}

export function lightAlmanac(books: AlmanacBooks, _at: string, _covered: ReadonlySet<string>): AlmanacBooks {
  const run = currentAlmanac(books.hub);
  if (!run || run.finished) return books;
  const day = dayForDate(run.date);
  const clue = run.clues[run.clueIndex]!;
  const answer = day.clues[run.clueIndex]!.answer;
  const next = submit(clue, day.clues[run.clueIndex]!.letter_bank, answer);
  if (next === clue) return books;
  const clues = run.clues.slice();
  clues[run.clueIndex] = next;
  const wrong = next.misses > clue.misses ? run.wrongGuesses + 1 : run.wrongGuesses;
  return store(books, { ...run, clues, wrongGuesses: wrong });
}

export function hintAlmanac(books: AlmanacBooks, at: string, viaAd = false): { books: AlmanacBooks; status: "free" | "paid" | "broke" | "none" | "plans" | "ad" } {
  const run = currentAlmanac(books.hub);
  if (!run || run.finished) return { books, status: "none" };
  const clue = run.clues[run.clueIndex]!;
  if (clue.phase !== "play") return { books, status: "none" };
  const step = clue.ladder ?? 0;
  if (step >= 3) return { books, status: "none" };
  const day = dayForDate(run.date);
  const source = day.clues[run.clueIndex]!;
  if (step >= 2) {
    const paid = spend(books.account, 60, "reveal:almanac", at);
    if (!paid.ok) return { books, status: "broke" };
    const clues = run.clues.slice();
    clues[run.clueIndex] = coinReveal(clue);
    return { books: store({ ...books, account: paid.account }, { ...run, clues }), status: "paid" };
  }
  const unlimited = books.account.isAllAccessMember || books.account.perks.includes("no-ads:almanac");
  let account = books.account;
  let status: "free" | "paid" | "broke" | "plans" | "ad" = "free";
  let free = run.hintsFreeLeft;
  let paid = run.hintsPaid;
  let ads = run.hintsAdUsed ?? 0;
  if (!unlimited) {
    if (viaAd) {
      if (ads >= PAID_HINTS) return { books, status: "plans" };
      ads += 1;
      status = "ad";
    } else if (free > 0) free -= 1;
    else if (ads < PAID_HINTS) return { books, status: "ad" };
    else {
      const spent = spendFor(account, "hint", "almanac", at);
      if (!spent.ok) return { books, status: "broke" };
      account = spent.account;
      paid += 1;
      status = "paid";
    }
  }
  const nextClue = step === 0 ? firstLetter(clue, source.letter_bank, source.answer) : lightStones(clue);
  if (nextClue === clue) return { books, status: "none" };
  const clues = run.clues.slice();
  clues[run.clueIndex] = nextClue;
  return { books: store({ ...books, account }, { ...run, clues, hintsFreeLeft: free, hintsPaid: paid, hintsAdUsed: ads }), status };
}

export function continueAlmanac(books: AlmanacBooks, at: string, covered: ReadonlySet<string>): AlmanacBooks {
  const run = currentAlmanac(books.hub);
  if (!run || run.finished) return books;
  const clues = run.clues.slice();
  const clue = clues[run.clueIndex]!;
  if (clue.phase === "reveal" && !clue.pip) clues[run.clueIndex] = markRevealed(clue);
  const current = clues[run.clueIndex]!;
  if (!current.pip) return books;
  if (run.clueIndex < 4) return store(books, { ...run, clues, clueIndex: run.clueIndex + 1 });
  return finish(books, { ...run, clues }, at, covered);
}

export function teachAlmanac(books: AlmanacBooks): AlmanacBooks {
  if (books.hub.almanac.taught) return books;
  return { ...books, hub: { ...books.hub, almanac: { ...books.hub.almanac, taught: true } } };
}

function finish(books: AlmanacBooks, run: AlmanacRun, at: string, covered: ReadonlySet<string>): AlmanacBooks {
  const pips = run.clues.map((clue) => clue.pip) as Pip[];
  const solved = pips.filter((pip) => pip === "clean" || pip === "hinted").length;
  const hints = run.clues.reduce((sum, clue) => sum + clue.hintsUsed, 0);
  const seals = sealsFor(pips, hints, run.wrongGuesses);
  let account = books.account;
  let hub = books.hub;
  const credit = creditFor(run, at);
  if (solved >= 1 && !run.credited && credit) {
    const cleared = applyDailyClear({ hub, account }, credit, "almanac", at, covered);
    account = cleared.account;
    hub = cleared.hub;
    if (seals === 3) account = applyEvents(account, [{ metric: "almanac.daily_clean_total", amount: 1 }], at);
  }
  const done: AlmanacRun = { ...run, finished: true, credited: solved >= 1 && Boolean(credit), seals, solved, practice: solved >= 1 && !credit };
  return store({ account, hub }, done);
}

function edit(books: AlmanacBooks, change: (clue: CluePlay, day: AlmanacDay, index: number) => CluePlay): AlmanacBooks {
  const run = currentAlmanac(books.hub);
  if (!run || run.finished) return books;
  const day = dayForDate(run.date);
  const next = change(run.clues[run.clueIndex]!, day, run.clueIndex);
  const clues = run.clues.slice();
  clues[run.clueIndex] = next;
  return store(books, { ...run, clues });
}

function store(books: AlmanacBooks, run: AlmanacRun): AlmanacBooks {
  return { account: books.account, hub: { ...books.hub, almanac: { ...books.hub.almanac, daily: run } } };
}
