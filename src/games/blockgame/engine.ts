import { sha256Words } from "../../core/sha256";
import { nextU32, xoshiro, type XoshiroState } from "../../core/xoshiro";

/** Code id only. No display name is shipped. */
export const GAME_ID = "blockgame";
export const SALT = `${GAME_ID}-v1`;
export const N = 8;

/** Board encoding matches the reference sim: "." empty, "#" stone, "o" dewdrop, "*" stone on a dewdrop. */
export type Cell = "." | "#" | "o" | "*";

export interface BlockBoard {
  rows: string[];
}

export function emptyBoard(): BlockBoard {
  return { rows: Array.from({ length: N }, () => ".".repeat(N)) };
}

export function seedWords(key: string): number[] {
  return sha256Words(key);
}

export interface BlockStreams {
  deal: XoshiroState;
  swap: XoshiroState;
  dewdrop: XoshiroState;
}

function streams(keyBase: string): BlockStreams {
  return {
    deal: xoshiro(seedWords(`${keyBase}|deal`).slice(0, 4)),
    swap: xoshiro(seedWords(`${keyBase}|swap`).slice(0, 4)),
    dewdrop: xoshiro(seedWords(`${keyBase}|dewdrop`).slice(0, 4)),
  };
}

export function dailyStreams(dateIso: string): BlockStreams {
  return streams(dateIso + SALT);
}

export function endlessStreams(runSeedHex: string): BlockStreams {
  return streams(`${runSeedHex}${GAME_ID}-endless-v1`);
}

export function drawU32s(state: XoshiroState, count: number): number[] {
  const copy = xoshiro(state);
  return Array.from({ length: count }, () => nextU32(copy));
}
