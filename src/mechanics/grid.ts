export const key = (r: number, c: number): string => `${r},${c}`;

export function parse(id: string): [number, number] {
  const i = id.indexOf(",");
  return [Number(id.slice(0, i)), Number(id.slice(i + 1))];
}

export function allCells(n: number): string[] {
  const out: string[] = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) out.push(key(r, c));
  return out;
}

/** Orthogonal neighbours in the same order as trio.py. */
export function neigh(r: number, c: number, n: number): string[] {
  const out: string[] = [];
  if (r > 0) out.push(key(r - 1, c));
  if (r + 1 < n) out.push(key(r + 1, c));
  if (c > 0) out.push(key(r, c - 1));
  if (c + 1 < n) out.push(key(r, c + 1));
  return out;
}

export function maskToList(mask: number, k: number): number[] {
  const out: number[] = [];
  for (let c = 0; c < k; c++) if (mask & (1 << c)) out.push(c);
  return out;
}

export function listToMask(colors: readonly number[]): number {
  let m = 0;
  for (const c of colors) m |= 1 << c;
  return m;
}
