import { describe, expect, it } from "vitest";
import { addDays } from "../src/core/time";
import {
  ALMANAC_DAYS,
  almanacNumber,
  dayForDate,
  dayIndexForNumber,
  validateAlmanacBank,
} from "../src/games/almanac/content";
import { backspace, freshClue, placeLetter, sealsFor, shareCard, spark, submit } from "../src/games/almanac/rules";
import {
  beginAlmanac,
  continueAlmanac,
  currentAlmanac,
  hintAlmanac,
  lightAlmanac,
  typeAlmanac,
  type AlmanacBooks,
} from "../src/games/almanac/session";
import { emptyAccount } from "../src/hub/account";
import { singleStreak } from "../src/hub/light";
import { emptyHub } from "../src/hub/state";

const DATE = "2026-12-17";
const cover = new Set<string>();

function fresh(): AlmanacBooks {
  return beginAlmanac({ account: emptyAccount(), hub: emptyHub() }, DATE);
}

function spell(books: AlmanacBooks, word: string): AlmanacBooks {
  let next = books;
  for (const letter of word) {
    const typed = typeAlmanac(next, letter);
    expect(typed.placed).toBe(true);
    next = typed.books;
  }
  return next;
}

function wrongWord(answer: string, bank: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const letter of bank) counts.set(letter, (counts.get(letter) ?? 0) + 1);
  const fits = (word: string) => {
    const need = new Map<string, number>();
    for (const letter of word) need.set(letter, (need.get(letter) ?? 0) + 1);
    return [...need].every(([letter, n]) => (counts.get(letter) ?? 0) >= n);
  };
  for (let i = 0; i < answer.length; i++) {
    for (const letter of bank) {
      if (letter === answer[i]) continue;
      const guess = `${answer.slice(0, i)}${letter}${answer.slice(i + 1)}`;
      if (guess !== answer && fits(guess)) return guess;
    }
  }
  throw new Error(`no wrong spelling for ${answer}`);
}

describe("almanac bank", () => {
  it("validates the shipped 90-day bank at load", () => {
    expect(validateAlmanacBank()).toEqual([]);
    expect(ALMANAC_DAYS).toHaveLength(90);
    expect(ALMANAC_DAYS[0]!.day_index).toBe(1);
    expect(ALMANAC_DAYS[89]!.day_index).toBe(90);
  });

  it("numbers Hub v1 day one as #1 and wraps the bank", () => {
    expect(almanacNumber(DATE)).toBe(1);
    expect(dayForDate(DATE).day_index).toBe(1);
    expect(dayForDate(DATE).clues[0]!.answer).toBe("FIREFLY");
    expect(dayIndexForNumber(90)).toBe(90);
    expect(almanacNumber(addDays(DATE, 89))).toBe(90);
    expect(dayForDate(addDays(DATE, 89)).day_index).toBe(90);
    expect(almanacNumber(addDays(DATE, 90))).toBe(91);
    expect(dayForDate(addDays(DATE, 90)).day_index).toBe(1);
  });
});

describe("almanac rules", () => {
  const day = dayForDate(DATE);
  const bank = day.clues[0]!.letter_bank;

  it("places, lifts with backspace, and lights an exact word", () => {
    let clue = freshClue(7);
    for (const letter of "FIREFLY") {
      const next = placeLetter(clue, bank, letter);
      expect(next).not.toBeNull();
      clue = next!;
    }
    clue = backspace(clue);
    expect(clue.placed.filter((socket) => socket != null)).toHaveLength(6);
    clue = placeLetter(clue, bank, "Y")!;
    const lit = submit(clue, bank, "FIREFLY");
    expect(lit.pip).toBe("clean");
    expect(lit.phase).toBe("fact");
  });

  it("counts a repeated miss and reveals on the third", () => {
    let clue = freshClue(7);
    const guess = wrongWord("FIREFLY", bank);
    for (const letter of guess) clue = placeLetter(clue, bank, letter)!;
    const once = submit(clue, bank, "FIREFLY");
    expect(once.phase).toBe("play");
    expect(once.misses).toBe(1);
    expect(once.placed.every((socket) => socket == null)).toBe(true);
    clue = once;
    for (const letter of guess) clue = placeLetter(clue, bank, letter)!;
    const twice = submit(clue, bank, "FIREFLY");
    expect(twice.repeated).toBe(true);
    clue = twice;
    for (const letter of guess) clue = placeLetter(clue, bank, letter)!;
    const third = submit(clue, bank, "FIREFLY");
    expect(third.phase).toBe("reveal");
    expect(third.misses).toBe(3);
  });

  it("locks the leftmost wrong slot and solves when the hint finishes the word", () => {
    let clue = freshClue(7);
    const hinted = spark(clue, bank, "FIREFLY");
    expect(hinted.locked.filter(Boolean)).toHaveLength(1);
    expect(hinted.hintsUsed).toBe(1);
    expect(hinted.pip).toBeNull();
    while (hinted.phase === "play" && clue.pip == null) {
      clue = spark(clue.pip ? clue : hinted, bank, "FIREFLY");
      break;
    }
    let play = freshClue(7);
    for (let i = 0; i < 7; i++) play = spark(play, bank, "FIREFLY");
    expect(play.pip).toBe("hinted");
    expect(play.phase).toBe("fact");
  });

  it("scores seals the way the spec's acceptance cases do", () => {
    const clean = "clean" as const;
    const hinted = "hinted" as const;
    expect(sealsFor([clean, clean, null, null, null], 0, 0)).toBe(0);
    expect(sealsFor([clean, clean, clean, null, null], 0, 0)).toBe(1);
    expect(sealsFor([clean, hinted, clean, clean, clean], 2, 0)).toBe(2);
    expect(sealsFor([clean, clean, clean, clean, clean], 0, 0)).toBe(3);
    expect(sealsFor([clean, clean, clean, clean, clean], 0, 1)).toBe(2);
  });

  it("keeps the answer out of the share card", () => {
    const card = shareCard(1, "Things That Glow at Night", ["clean", "clean", "hinted", "clean", "revealed"]);
    expect(card.text).toBe("Almanac #1 · Things That Glow at Night\nclean · clean · hint · clean · shown · 4/5\ncinderlamp.app");
    expect(card.fallback).toBe("Cinderlamp Almanac #1: 4/5, 3 clean, 1 hinted, 1 revealed");
    expect(card.text).not.toContain("FIREFLY");
    expect(card.fallback).not.toContain("FIREFLY");
  });
});

describe("almanac session", () => {
  it("runs the hint ladder in order and charges 60 Coins to reveal", () => {
    const books = fresh();
    const first = hintAlmanac(books, "t");
    expect(first.status).toBe("free");
    const clue = currentAlmanac(first.books.hub)!.clues[0]!;
    expect(clue.ladder).toBe(1);
    expect(clue.locked[0]).toBe(true);
    expect(hintAlmanac(first.books, "t").status).toBe("broke");
    first.books.account = { ...first.books.account, coins: 40 };
    const lit = hintAlmanac(first.books, "t");
    expect(lit.status).toBe("paid");
    expect(currentAlmanac(lit.books.hub)!.clues[0]!.lit).toBe(true);
    const broke = hintAlmanac(lit.books, "t");
    expect(broke.status).toBe("broke");
    broke.books.account = { ...broke.books.account, coins: 60 };
    const revealed = hintAlmanac(broke.books, "t");
    expect(revealed.status).toBe("paid");
    expect(revealed.books.account.coins).toBe(0);
    expect(currentAlmanac(revealed.books.hub)!.clues[0]!.phase).toBe("reveal");
  });

  it("lets All-Access and Almanac No Ads hint without Coins", () => {
    const member = fresh();
    member.account = { ...member.account, isAllAccessMember: true, coins: 0 };
    expect(hintAlmanac(member, "t").status).toBe("free");
    const perk = fresh();
    perk.account = { ...perk.account, perks: ["no-ads:almanac"], coins: 0 };
    const hinted = hintAlmanac(perk, "t");
    expect(hinted.status).toBe("free");
    expect(hinted.books.account.coins).toBe(0);
  });

  it("lights the hub, pays Coins, and grows the streak on a solved page", () => {
    let books = fresh();
    const day = dayForDate(DATE);
    for (const clue of day.clues) {
      books = spell(books, clue.answer);
      books = lightAlmanac(books, "t", cover);
      books = continueAlmanac(books, "t", cover);
    }
    const run = currentAlmanac(books.hub)!;
    expect(run.finished).toBe(true);
    expect(run.solved).toBe(5);
    expect(run.seals).toBe(3);
    expect(books.hub.cleared[DATE]).toContain("almanac");
    expect(books.account.coins).toBe(10 + 25 + 25 + 75);
    expect(books.account.achievements.al_first_page?.status).toBe("claimed");
    expect(books.account.achievements.al_clean_page?.status).toBe("claimed");
    const later = addDays(DATE, 1);
    let next = beginAlmanac(books, later);
    for (const clue of dayForDate(later).clues) {
      next = spell(next, clue.answer);
      next = lightAlmanac(next, "t", cover);
      next = continueAlmanac(next, "t", cover);
    }
    const streak = singleStreak({
      today: later,
      from: DATE,
      has: (date) => (next.hub.cleared[date] ?? []).includes("almanac"),
      forgive: () => false,
    });
    expect(streak.current).toBe(2);
  });

  it("withholds the hub light when every clue is revealed", () => {
    let books = fresh();
    const day = dayForDate(DATE);
    for (const clue of day.clues) {
      const guess = wrongWord(clue.answer, clue.letter_bank);
      for (let miss = 0; miss < 3; miss++) {
        books = spell(books, guess);
        books = lightAlmanac(books, "t", cover);
      }
      const play = currentAlmanac(books.hub)!;
      expect(play.clues[play.clueIndex]!.phase).toBe("reveal");
      books = continueAlmanac(books, "t", cover);
    }
    const run = currentAlmanac(books.hub)!;
    expect(run.finished).toBe(true);
    expect(run.solved).toBe(0);
    expect(run.seals).toBe(0);
    expect(run.credited).toBe(false);
    expect(books.hub.cleared[DATE]).toBeUndefined();
    expect(books.account.coins).toBe(0);
  });
});
