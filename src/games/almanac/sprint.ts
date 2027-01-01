import { addDays } from "../../core/time";
import type { AlmanacBooks, AlmanacRun } from "./session";
import { ALMANAC_DAYS, dayForDate, type AlmanacDay } from "./content";
import { freshClue } from "./rules";
import { almanacNumber } from "./content";

export const SPRINT_CATEGORIES = ["astronomy", "botany", "folklore", "moonlight", "curiosities", "mixed"] as const;
export type SprintCategory = (typeof SPRINT_CATEGORIES)[number];

export function sprintAllowance(member: boolean, hubDay: string, sprintDay: string | null, used: number): { allowed: boolean; used: number } {
  const count = sprintDay === hubDay ? used : 0;
  if (member) return { allowed: true, used: count };
  return { allowed: count < 1, used: count };
}

/** Past days at least 7 Hub days old, so a sprint cannot leak a recent daily. */
export function sprintPool(today: string, category: SprintCategory): AlmanacDay[] {
  const cutoff = addDays(today, -7);
  return ALMANAC_DAYS.filter((day) => {
    const date = addDays("2026-12-17", day.day_index - 1);
    if (date > cutoff) return false;
    return category === "mixed" || day.category === category;
  });
}

export function beginSprint(books: AlmanacBooks, today: string, category: SprintCategory, member: boolean): { books: AlmanacBooks; ok: boolean; reason?: "limit" | "empty" } {
  const slot = books.hub.almanac;
  const gate = sprintAllowance(member, today, slot.sprintDay, slot.sprintsToday);
  if (!gate.allowed) return { books, ok: false, reason: "limit" };
  const pool = sprintPool(today, category);
  if (!pool.length) return { books, ok: false, reason: "empty" };
  const day = pool[gate.used % pool.length] ?? dayForDate(addDays(today, -8));
  const run: AlmanacRun = {
    date: today,
    n: almanacNumber(today),
    dayIndex: day.day_index,
    theme: category === "mixed" ? day.theme_title : `${category[0]!.toUpperCase()}${category.slice(1)} Sprint`,
    category: day.category,
    clueIndex: 0,
    clues: day.clues.map((clue) => freshClue(clue.answer.length)),
    hintsFreeLeft: 1,
    hintsPaid: 0,
    hintsAdUsed: 0,
    finished: false,
    credited: false,
    seals: 0,
    solved: 0,
    wrongGuesses: 0,
    practice: true,
    sprint: true,
  };
  return {
    ok: true,
    books: {
      account: books.account,
      hub: {
        ...books.hub,
        almanac: {
          ...slot,
          sprint: run,
          sprintDay: today,
          sprintsToday: gate.used + 1,
        },
      },
    },
  };
}
