const MASK = 0xffffffffffffffffn;

/** FNV-1a 64, matching the Rust reference. */
export function fnv1a64(text: string): bigint {
  let hash = 0xcbf29ce484222325n;
  for (let i = 0; i < text.length; i++) {
    hash ^= BigInt(text.charCodeAt(i));
    hash = (hash * 0x100000001b3n) & MASK;
  }
  return hash;
}

export function splitmix(state: bigint): { state: bigint; value: bigint } {
  const next = (state + 0x9e3779b97f4a7c15n) & MASK;
  let z = next;
  z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & MASK;
  z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & MASK;
  z = (z ^ (z >> 31n)) & MASK;
  return { state: next, value: z };
}

export function below(state: bigint, n: number): { state: bigint; index: number } {
  const next = splitmix(state);
  return { state: next.state, index: Number(next.value % BigInt(n)) };
}

/** Fisher-Yates from the end. Returns K full vials. The caller adds the empty ones. */
export function deal(state: bigint, k: number, c: number): { state: bigint; vials: number[][] } {
  const units: number[] = [];
  for (let color = 1; color <= k; color++) {
    for (let i = 0; i < c; i++) units.push(color);
  }
  let rng = state;
  for (let i = units.length - 1; i >= 1; i--) {
    const roll = below(rng, i + 1);
    rng = roll.state;
    const swap = units[i]!;
    units[i] = units[roll.index]!;
    units[roll.index] = swap;
  }
  const vials: number[][] = [];
  for (let vial = 0; vial < k; vial++) vials.push(units.slice(vial * c, (vial + 1) * c));
  return { state: rng, vials };
}

export function dealPair(seed: bigint, k: number, e: number, c: number): { state: bigint; room: number[][]; mirror: number[][] } {
  const room = deal(seed, k, c);
  const mirror = deal(room.state, k, c);
  const empty = () => Array.from({ length: e }, () => [] as number[]);
  return { state: mirror.state, room: [...room.vials, ...empty()], mirror: [...mirror.vials, ...empty()] };
}
