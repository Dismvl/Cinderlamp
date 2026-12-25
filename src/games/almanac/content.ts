import { HUB_V1_EPOCH, puzzleNumber } from "../../core/time";
import bankFile from "./bank.json";

export interface AlmanacClue {
  order: number;
  difficulty: number;
  clue: string;
  answer: string;
  letter_bank: string[];
  fact_note: string;
}

export interface AlmanacDay {
  day_index: number;
  theme_id: string;
  theme_title: string;
  category: string;
  clues: AlmanacClue[];
}

interface BankFile {
  schema_version: number;
  days: AlmanacDay[];
}

const bank = bankFile as unknown as BankFile;

export const ALMANAC_DAYS: readonly AlmanacDay[] = bank.days;
export const ALMANAC_EPOCH = HUB_V1_EPOCH;

export function almanacNumber(date: string): number {
  return puzzleNumber(date, ALMANAC_EPOCH);
}

export function dayIndexForNumber(n: number, length = ALMANAC_DAYS.length): number {
  const mod = ((n - 1) % length + length) % length;
  return mod + 1;
}

export function dayForDate(date: string): AlmanacDay {
  const index = dayIndexForNumber(almanacNumber(date));
  return ALMANAC_DAYS[index - 1]!;
}

const CATS = new Set(["astronomy", "botany", "folklore", "moonlight", "curiosities"]);

/** Spec §9.3 plus the 90-day bank rules. Returns error strings. */
export function validateAlmanacBank(days: readonly AlmanacDay[] = ALMANAC_DAYS, schema = bank.schema_version): string[] {
  const errors: string[] = [];
  if (schema !== 1) errors.push("schema_version");
  if (days.length !== 90) errors.push(`A: expected 90 days, got ${days.length}`);
  const ids = new Set<string>();
  const answers: string[] = [];
  const counts: Record<string, number> = {};
  days.forEach((day, index) => {
    const label = `day ${index + 1}`;
    if (day.day_index !== index + 1) errors.push(`${label}: day_index`);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(day.theme_id) || ids.has(day.theme_id)) errors.push(`${label}: theme_id`);
    ids.add(day.theme_id);
    if (!day.theme_title || day.theme_title.length > 40) errors.push(`${label}: theme_title`);
    if (!CATS.has(day.category)) errors.push(`${label}: category`);
    counts[day.category] = (counts[day.category] ?? 0) + 1;
    if (day.clues.length !== 5) {
      errors.push(`${label}: clue count`);
      return;
    }
    if (day.clues.map((clue) => clue.order).join() !== "1,2,3,4,5") errors.push(`${label}: order`);
    const seen = new Set<string>();
    for (const clue of day.clues) {
      const q = `${label} clue ${clue.order}`;
      if (clue.difficulty !== clue.order) errors.push(`${q}: difficulty`);
      if (!clue.clue || clue.clue.length > 110) errors.push(`${q}: clue length`);
      if (!/^[A-Z]{4,10}$/.test(clue.answer)) errors.push(`${q}: answer`);
      if (clue.answer && clue.clue.toLowerCase().includes(clue.answer.toLowerCase())) errors.push(`${q}: answer in clue`);
      if (seen.has(clue.answer)) errors.push(`${q}: duplicate answer in day`);
      seen.add(clue.answer);
      answers.push(clue.answer);
      const bankLetters = clue.letter_bank;
      if (bankLetters.length < 10 || bankLetters.length > 12 || bankLetters.some((letter) => !/^[A-Z]$/.test(letter))) errors.push(`${q}: letter_bank shape`);
      const have = countLetters(bankLetters);
      const need = countLetters(clue.answer);
      if ([...need].some(([letter, n]) => (have.get(letter) ?? 0) < n)) errors.push(`${q}: bank missing answer letters`);
      const want = Math.max(10, Math.min(12, clue.answer.length + 3));
      if (bankLetters.length !== want) errors.push(`${q}: bank length`);
      if (!clue.fact_note.trim()) errors.push(`${q}: fact_note`);
      if (!/[.!?]$/.test(clue.clue.trim())) errors.push(`${q}: clue is not a sentence`);
      if (isSubsequence(clue.answer, bankLetters)) errors.push(`${q}: bank spells answer in order`);
    }
  });
  for (const cat of CATS) {
    if (counts[cat] !== 18) errors.push(`B: category ${cat} has ${counts[cat] ?? 0}`);
  }
  for (let i = 0; i < days.length; i++) {
    const next = days[(i + 1) % days.length]!;
    if (days[i]!.category === next.category) errors.push(`C: days ${days[i]!.day_index} and ${next.day_index} share category`);
  }
  if (new Set(answers).size !== answers.length) errors.push("D: duplicate answers across bank");
  if (answers.length !== 450) errors.push(`D: expected 450 answers, got ${answers.length}`);
  return errors;
}

function countLetters(text: string | readonly string[]): Map<string, number> {
  const counts = new Map<string, number>();
  const letters = typeof text === "string" ? text.split("") : text;
  for (const letter of letters) counts.set(letter, (counts.get(letter) ?? 0) + 1);
  return counts;
}

function isSubsequence(word: string, bank: readonly string[]): boolean {
  let at = 0;
  for (const letter of bank) {
    if (letter === word[at]) at += 1;
    if (at === word.length) return true;
  }
  return false;
}

if (validateAlmanacBank().length > 0) {
  throw new Error(`Almanac bank failed validation: ${validateAlmanacBank().slice(0, 4).join("; ")}`);
}
