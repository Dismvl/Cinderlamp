export type Pip = "clean" | "hinted" | "revealed";

export interface CluePlay {
  placed: (number | null)[];
  locked: boolean[];
  misses: number;
  hintsUsed: number;
  ladder: number;
  lit: boolean;
  pip: Pip | null;
  phase: "play" | "fact" | "reveal";
  lastGuess: string | null;
  repeated: boolean;
}

export function freshClue(length: number): CluePlay {
  return {
    placed: Array.from({ length }, () => null),
    locked: Array.from({ length }, () => false),
    misses: 0,
    hintsUsed: 0,
    ladder: 0,
    lit: false,
    pip: null,
    phase: "play",
    lastGuess: null,
    repeated: false,
  };
}

export function spelled(clue: CluePlay, bank: readonly string[]): string {
  return clue.placed.map((socket) => (socket == null ? "" : bank[socket]!)).join("");
}

export function filled(clue: CluePlay): boolean {
  return clue.placed.every((socket) => socket != null);
}

export function placeStone(clue: CluePlay, bank: readonly string[], socket: number): CluePlay {
  if (clue.phase !== "play" || clue.pip) return clue;
  if (socket < 0 || socket >= bank.length) return clue;
  if (clue.placed.includes(socket)) return clue;
  const slot = clue.placed.findIndex((value, index) => value == null && !clue.locked[index]);
  if (slot < 0) return clue;
  const placed = clue.placed.slice();
  placed[slot] = socket;
  return { ...clue, placed, repeated: false };
}

export function liftBlank(clue: CluePlay, index: number): CluePlay {
  if (clue.phase !== "play" || clue.locked[index] || clue.placed[index] == null) return clue;
  const placed = clue.placed.slice();
  placed[index] = null;
  return { ...clue, placed };
}

export function backspace(clue: CluePlay): CluePlay {
  for (let i = clue.placed.length - 1; i >= 0; i--) {
    if (clue.placed[i] != null && !clue.locked[i]) return liftBlank(clue, i);
  }
  return clue;
}

export function placeLetter(clue: CluePlay, bank: readonly string[], letter: string): CluePlay | null {
  const used = new Set(clue.placed.filter((socket): socket is number => socket != null));
  const socket = bank.findIndex((stone, index) => stone === letter && !used.has(index));
  if (socket < 0) return null;
  return placeStone(clue, bank, socket);
}

export function submit(clue: CluePlay, bank: readonly string[], answer: string): CluePlay {
  if (clue.phase !== "play" || !filled(clue)) return clue;
  const guess = spelled(clue, bank);
  if (guess === answer) {
    return { ...clue, pip: clue.hintsUsed > 0 ? "hinted" : "clean", phase: "fact", repeated: false };
  }
  const placed = clue.placed.map((socket, index) => (clue.locked[index] ? socket : null));
  const misses = clue.misses + 1;
  return {
    ...clue,
    placed,
    misses,
    lastGuess: guess,
    repeated: guess === clue.lastGuess,
    phase: misses >= 3 ? "reveal" : "play",
  };
}

export function spark(clue: CluePlay, bank: readonly string[], answer: string): CluePlay {
  if (clue.phase !== "play" || clue.pip) return clue;
  const placed = clue.placed.slice();
  const locked = clue.locked.slice();
  const slot = answer.split("").findIndex((letter, index) => placed[index] == null || bank[placed[index]!] !== letter);
  if (slot < 0) return clue;
  if (placed[slot] != null && !locked[slot]) placed[slot] = null;
  const used = () => new Set(placed.filter((socket): socket is number => socket != null));
  let source = bank.findIndex((letter, index) => letter === answer[slot] && !used().has(index));
  if (source < 0) {
    const donor = placed.findIndex((socket, index) => index !== slot && socket != null && !locked[index] && bank[socket] === answer[slot]);
    if (donor >= 0) {
      source = placed[donor]!;
      placed[donor] = null;
    }
  }
  if (source < 0) return clue;
  placed[slot] = source;
  locked[slot] = true;
  const solved = answer.split("").every((letter, index) => placed[index] != null && bank[placed[index]!] === letter);
  return {
    ...clue,
    placed,
    locked,
    hintsUsed: clue.hintsUsed + 1,
    pip: solved ? "hinted" : clue.pip,
    phase: solved ? "fact" : clue.phase,
  };
}

/** Step 1: lock the answer's first letter in slot 1. */
export function firstLetter(clue: CluePlay, bank: readonly string[], answer: string): CluePlay {
  if (clue.phase !== "play" || (clue.ladder ?? 0) !== 0) return clue;
  const placed = clue.placed.slice();
  const locked = clue.locked.slice();
  if (placed[0] != null && bank[placed[0]!] !== answer[0] && !locked[0]) placed[0] = null;
  if (placed[0] == null || bank[placed[0]!] !== answer[0]) {
    const used = new Set(placed.filter((socket): socket is number => socket != null));
    let source = bank.findIndex((letter, index) => letter === answer[0] && !used.has(index));
    if (source < 0) {
      const donor = placed.findIndex((socket, index) => index !== 0 && socket != null && !locked[index] && bank[socket] === answer[0]);
      if (donor >= 0) {
        source = placed[donor]!;
        placed[donor] = null;
      }
    }
    if (source < 0) return clue;
    placed[0] = source;
  }
  locked[0] = true;
  const solved = answer.split("").every((letter, index) => placed[index] != null && bank[placed[index]!] === letter);
  return {
    ...clue,
    placed,
    locked,
    ladder: 1,
    hintsUsed: clue.hintsUsed + 1,
    pip: solved ? "hinted" : clue.pip,
    phase: solved ? "fact" : clue.phase,
  };
}

/** Step 2: light the bank stones that belong to the answer. Does not solve the clue. */
export function lightStones(clue: CluePlay): CluePlay {
  if (clue.phase !== "play" || (clue.ladder ?? 0) !== 1) return clue;
  return { ...clue, ladder: 2, lit: true, hintsUsed: clue.hintsUsed + 1 };
}

/** Step 3: show the answer and end the clue as revealed, not solved. */
export function coinReveal(clue: CluePlay): CluePlay {
  if (clue.phase !== "play" || (clue.ladder ?? 0) < 2) return clue;
  return { ...clue, ladder: 3, phase: "reveal", pip: null };
}

export function markRevealed(clue: CluePlay): CluePlay {
  return { ...clue, pip: "revealed", phase: "play" };
}

export function sealsFor(pips: readonly (Pip | null)[], hints: number, wrong: number): number {
  const solved = pips.filter((pip) => pip === "clean" || pip === "hinted").length;
  if (solved < 3) return 0;
  if (solved < 5) return 1;
  if (hints === 0 && wrong === 0) return 3;
  return 2;
}

export function shareCard(n: number, theme: string, pips: readonly Pip[]): { text: string; fallback: string } {
  const glyph = { clean: "clean", hinted: "hint", revealed: "shown" };
  const solved = pips.filter((pip) => pip === "clean" || pip === "hinted").length;
  const clean = pips.filter((pip) => pip === "clean").length;
  const hinted = pips.filter((pip) => pip === "hinted").length;
  const revealed = pips.filter((pip) => pip === "revealed").length;
  const text = [`Almanac #${n} · ${theme}`, `${pips.map((pip) => glyph[pip]).join(" · ")} · ${solved}/5`, "cinderlamp.app"].join("\n");
  const fallback = `Cinderlamp Almanac #${n}: ${solved}/5, ${clean} clean, ${hinted} hinted${revealed ? `, ${revealed} revealed` : ""}`;
  return { text, fallback };
}
