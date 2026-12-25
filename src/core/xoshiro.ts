export type XoshiroState = [number, number, number, number];

const ZERO: XoshiroState = [0x9e3779b9, 0x243f6a88, 0xb7e15162, 0x5851f42d];

export function xoshiro(words: readonly number[]): XoshiroState {
  const state: XoshiroState = [
    (words[0] ?? 0) >>> 0,
    (words[1] ?? 0) >>> 0,
    (words[2] ?? 0) >>> 0,
    (words[3] ?? 0) >>> 0,
  ];
  if (state.every((word) => word === 0)) return [...ZERO];
  return state;
}

function rotl(x: number, k: number): number {
  return ((x << k) | (x >>> (32 - k))) >>> 0;
}

/** xoshiro128** — mutates `state` and returns the next uint32. */
export function nextU32(state: XoshiroState): number {
  const s0 = state[0];
  const s1 = state[1];
  let s2 = state[2];
  let s3 = state[3];
  const result = Math.imul(rotl(Math.imul(s1, 5) >>> 0, 7), 9) >>> 0;
  const t = (s1 << 9) >>> 0;
  s2 = (s2 ^ s0) >>> 0;
  s3 = (s3 ^ s1) >>> 0;
  const n1 = (s1 ^ s2) >>> 0;
  const n0 = (s0 ^ s3) >>> 0;
  s2 = (s2 ^ t) >>> 0;
  s3 = rotl(s3, 11);
  state[0] = n0;
  state[1] = n1;
  state[2] = s2;
  state[3] = s3;
  return result;
}

/** Unbiased integer in [0, n). */
export function uniform(state: XoshiroState, n: number): number {
  const limit = Math.floor(4294967296 / n) * n;
  for (;;) {
    const x = nextU32(state);
    if (x < limit) return x % n;
  }
}

export function copyState(state: readonly number[]): XoshiroState {
  return [state[0]! >>> 0, state[1]! >>> 0, state[2]! >>> 0, state[3]! >>> 0];
}
