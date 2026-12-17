import { dealPair, fnv1a64 } from "./rng";
import { explore, parseLevel, won, type Boards } from "./rules";

export const TUTORIALS = [
  "3|3|112,22,1|221,11,2",
  "3|4|221,121,,|122,211,,",
  "3|3|221,112,|122,112,",
  "3|4|133,211,223,|332,322,111,",
  "3|4|331,122,132,|311,221,323,",
] as const;

export interface Level {
  C: number;
  room: number[][];
  mirror: number[][];
  par: number | null;
}

/** Seeded 3/1/3 daily. Same date, same board. Full casual-stuck tiering is not run on device. */
export function generateDaily(date: string): Level {
  let state = fnv1a64(`mirrorwick-daily:${date}`);
  for (let attempt = 0; attempt < 40; attempt++) {
    const dealt = dealPair(state, 3, 1, 3);
    state = dealt.state;
    const boards: Boards = { room: dealt.room, mirror: dealt.mirror };
    if (won(boards, 3) || same(boards)) continue;
    const analysis = explore(boards, 3, 5_000);
    if (analysis.capped || analysis.opt < 4 || analysis.opt > 14) continue;
    return { C: 3, room: boards.room, mirror: boards.mirror, par: analysis.opt };
  }
  const fallback = parseLevel(TUTORIALS[1]);
  return { C: fallback.C, room: fallback.room, mirror: fallback.mirror, par: 4 };
}

export function tutorial(index: number): Level {
  const parsed = parseLevel(TUTORIALS[index] ?? TUTORIALS[0]);
  return { C: parsed.C, room: parsed.room, mirror: parsed.mirror, par: null };
}

function same(boards: Boards): boolean {
  return JSON.stringify(boards.room) === JSON.stringify(boards.mirror);
}
