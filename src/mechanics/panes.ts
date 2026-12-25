import { PyRandom, pyRound, pyRoundDigits } from "../core/pyrandom";
import { allCells, key, listToMask, maskToList, parse } from "./grid";

export interface PanesClue {
  r: number;
  c: number;
  set: number[];
}

export interface PanesGrade {
  rounds: number;
  t2: number;
  density: number;
  score: number;
}

export interface PanesBoard {
  n: number;
  k: number;
  clues: PanesClue[];
  sol: number[][];
  grade: PanesGrade;
  attempts: number;
}

interface Tier {
  n: number;
  k: number;
  rules: "T1" | "T2";
  t2: number;
  floor: number;
  rmin: number;
  rmax: number;
  parMs: number;
}

export const PANES_TIERS: Record<string, Tier> = {
  mon: { n: 4, k: 3, rules: "T1", t2: 0, floor: 0.55, rmin: 1, rmax: 3, parMs: 60_000 },
  tue: { n: 5, k: 3, rules: "T1", t2: 0, floor: 0.5, rmin: 2, rmax: 4, parMs: 75_000 },
  wed: { n: 5, k: 3, rules: "T1", t2: 0, floor: 0, rmin: 3, rmax: 6, parMs: 90_000 },
  thu: { n: 5, k: 4, rules: "T1", t2: 0, floor: 0, rmin: 3, rmax: 8, parMs: 100_000 },
  fri: { n: 6, k: 3, rules: "T1", t2: 0, floor: 0, rmin: 3, rmax: 8, parMs: 120_000 },
  sat: { n: 6, k: 4, rules: "T1", t2: 0, floor: 0, rmin: 4, rmax: 10, parMs: 140_000 },
  sun: { n: 6, k: 4, rules: "T1", t2: 0, floor: 0, rmin: 5, rmax: 12, parMs: 160_000 },
};

export const PANE_COLORS = [
  { id: "rose", name: "Rose" },
  { id: "iris", name: "Iris" },
  { id: "marigold", name: "Marigold" },
  { id: "seafoam", name: "Seafoam" },
] as const;

/** Touching panes of joint (i, j), trio.py st_cells_of order. */
export function panesTouch(n: number, i: number, j: number): string[] {
  const out: string[] = [];
  for (const a of [i - 1, i]) {
    for (const b of [j - 1, j]) {
      if (a >= 0 && a < n && b >= 0 && b < n) out.push(key(a, b));
    }
  }
  return out;
}

interface ClueI {
  id: string;
  cells: string[];
  mask: number;
}

function asClues(n: number, clues: PanesClue[]): ClueI[] {
  return clues.map((c) => ({
    id: key(c.r, c.c),
    cells: panesTouch(n, c.r, c.c),
    mask: listToMask(c.set),
  }));
}

function fullMask(k: number): number {
  return (1 << k) - 1;
}

/** T1 generalised arc consistency. Mutates dom (bitmasks). */
export function panesGac(
  clues: ClueI[],
  dom: Map<string, number>,
): { ok: boolean; rounds: number } {
  let rounds = 0;
  while (true) {
    const snap = new Map(dom);
    let changed = false;
    for (const clue of clues) {
      const lists = clue.cells.map((x) => maskToList(snap.get(x) ?? 0, 4));
      const sup = new Map<string, number>();
      for (const x of clue.cells) sup.set(x, 0);
      const rec = (i: number, acc: number[]) => {
        if (i === lists.length) {
          let got = 0;
          for (const c of acc) got |= 1 << c;
          if (got === clue.mask) {
            for (let t = 0; t < clue.cells.length; t++) {
              const x = clue.cells[t]!;
              sup.set(x, (sup.get(x) ?? 0) | (1 << acc[t]!));
            }
          }
          return;
        }
        for (const c of lists[i]!) {
          acc.push(c);
          rec(i + 1, acc);
          acc.pop();
        }
      };
      rec(0, []);
      for (const x of clue.cells) {
        const nd = (dom.get(x) ?? 0) & (sup.get(x) ?? 0);
        if (nd !== dom.get(x)) {
          dom.set(x, nd);
          changed = true;
          if (!nd) return { ok: false, rounds: rounds + 1 };
        }
      }
    }
    if (!changed) return { ok: true, rounds };
    rounds += 1;
  }
}

export function panesSolve(
  n: number,
  k: number,
  clues: PanesClue[],
  rules: "T1" | "T2" = "T1",
  t2limit = 0,
  seedDom?: Map<string, number>,
): { solved: boolean; contradiction: boolean; rounds: number; t2: number; dom: Map<string, number> } {
  const parsed = asClues(n, clues);
  const cells = allCells(n);
  const dom = seedDom ?? new Map(cells.map((x) => [x, fullMask(k)]));
  const g = panesGac(parsed, dom);
  let rounds = g.rounds;
  let t2 = 0;
  if (!g.ok) return { solved: false, contradiction: true, rounds, t2: 0, dom };
  const open = () => cells.some((x) => maskToList(dom.get(x) ?? 0, k).length !== 1);
  while (open()) {
    if (rules !== "T2" || t2 >= t2limit) break;
    let prog = false;
    for (const x of cells) {
      const opts = maskToList(dom.get(x) ?? 0, k);
      if (opts.length < 2) continue;
      for (const col of opts) {
        const trial = new Map<string, number>();
        for (const [y, d] of dom) trial.set(y, d);
        trial.set(x, 1 << col);
        if (!panesGac(parsed, trial).ok) {
          dom.set(x, (dom.get(x) ?? 0) & ~(1 << col));
          prog = true;
          break;
        }
      }
      if (prog) break;
    }
    if (!prog) break;
    t2 += 1;
    const again = panesGac(parsed, dom);
    rounds += again.rounds;
    if (!again.ok) return { solved: false, contradiction: true, rounds, t2, dom };
  }
  const solved = cells.every((x) => maskToList(dom.get(x) ?? 0, k).length === 1);
  return { solved, contradiction: false, rounds, t2, dom };
}

function grade(n: number, nclues: number, res: { rounds: number; t2: number }): PanesGrade {
  const joints = (n + 1) * (n + 1);
  const dens = nclues / joints;
  return {
    rounds: res.rounds,
    t2: res.t2,
    density: pyRoundDigits(dens, 2),
    score: res.rounds + 4 * res.t2 + pyRound(10 * (1 - dens)),
  };
}

export function panesGenerate(tier: string, seed: number, attempts = 40): PanesBoard | null {
  const p = PANES_TIERS[tier];
  if (!p) throw new Error(`unknown panes tier ${tier}`);
  const rng = new PyRandom(seed);
  const n = p.n;
  const k = p.k;
  const joints: string[] = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) joints.push(key(i, j));
  for (let a = 0; a < attempts; a++) {
    const sol = new Map<string, number>();
    const used = new Set<number>();
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const col = rng.randrange(k);
        sol.set(key(r, c), col);
        used.add(col);
      }
    }
    if (used.size < k) continue;
    const all = new Map<string, number>();
    for (const id of joints) {
      const [i, j] = parse(id);
      let mask = 0;
      for (const cell of panesTouch(n, i, j)) mask |= 1 << sol.get(cell)!;
      all.set(id, mask);
    }
    let clues = new Map(all);
    const order = joints.slice();
    rng.shuffle(order);
    const floor = Math.ceil(p.floor * joints.length);
    for (const v of order) {
      if (clues.size <= floor) break;
      const t = new Map(clues);
      t.delete(v);
      if (panesSolve(n, k, masksToClues(t), p.rules, p.t2).solved) clues = t;
    }
    const list = masksToClues(clues);
    const res = panesSolve(n, k, list, p.rules, p.t2);
    if (!res.solved) continue;
    if (p.rules === "T2" && res.t2 === 0) continue;
    if (p.rmin <= res.rounds && res.rounds <= p.rmax) {
      const grid: number[][] = [];
      for (let r = 0; r < n; r++) {
        const row: number[] = [];
        for (let c = 0; c < n; c++) row.push(sol.get(key(r, c))!);
        grid.push(row);
      }
      return { n, k, clues: list, sol: grid, grade: grade(n, list.length, res), attempts: a + 1 };
    }
  }
  return null;
}

function masksToClues(clues: Map<string, number>): PanesClue[] {
  const out: PanesClue[] = [];
  for (const [id, mask] of clues) {
    const [r, c] = parse(id);
    out.push({ r, c, set: maskToSorted(mask) });
  }
  return out;
}

function maskToSorted(mask: number): number[] {
  const s: number[] = [];
  for (let c = 0; c < 8; c++) if (mask & (1 << c)) s.push(c);
  return s;
}

export function panesValidate(board: PanesBoard, tier: string): {
  unique: boolean;
  noguess: boolean;
  inBand: boolean;
  grade: PanesGrade;
} {
  const p = PANES_TIERS[tier];
  if (!p) throw new Error(`unknown panes tier ${tier}`);
  const res = panesSolve(board.n, board.k, board.clues, p.rules, p.t2);
  const g = grade(board.n, board.clues.length, res);
  return {
    unique: panesCount(board, 2) === 1,
    noguess: res.solved,
    inBand: p.rmin <= res.rounds && res.rounds <= p.rmax,
    grade: g,
  };
}

/** Exhaustive count with partial-joint pruning. Cap 2 unless cap is 0. */
export function panesCount(board: PanesBoard, cap = 2): number {
  const n = board.n;
  const k = board.k;
  const cells = allCells(n);
  const clues = asClues(n, board.clues);
  const touch = new Map<string, ClueI[]>();
  for (const x of cells) touch.set(x, []);
  for (const clue of clues) for (const x of clue.cells) touch.get(x)!.push(clue);
  const g = new Map<string, number>();
  let found = 0;
  const limit = cap === 0 ? Infinity : cap;
  const okClue = (clue: ClueI): boolean => {
    let got = 0;
    let rem = 0;
    for (const x of clue.cells) {
      if (g.has(x)) got |= 1 << g.get(x)!;
      else rem++;
    }
    if (got & ~clue.mask) return false;
    let missing = 0;
    const need = clue.mask & ~got;
    for (let c = 0; c < k; c++) if (need & (1 << c)) missing++;
    return missing <= rem;
  };
  const rec = (i: number) => {
    if (found >= limit) return;
    if (i === cells.length) {
      found++;
      return;
    }
    const x = cells[i]!;
    for (let c = 0; c < k; c++) {
      g.set(x, c);
      let good = true;
      for (const clue of touch.get(x)!) {
        if (!okClue(clue)) {
          good = false;
          break;
        }
      }
      if (good) rec(i + 1);
      g.delete(x);
    }
  };
  rec(0);
  return found;
}

export interface PanesHint {
  kind: "wrong" | "single" | "exclude" | "last_supplier" | "none";
  text: string;
  joint?: { r: number; c: number };
  color?: number;
  cell?: { r: number; c: number };
}

function colorName(i: number): string {
  return PANE_COLORS[i]?.name ?? `colour ${i}`;
}

/** Four Pondstones hint outcomes: wrong, single, exclude, last_supplier. */
export function panesHint(board: PanesBoard, fills: (number | null)[][]): PanesHint {
  const n = board.n;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const v = fills[r]?.[c];
      if (v != null && v !== board.sol[r]?.[c]) {
        return { kind: "wrong", text: "Something's off: run Check." };
      }
    }
  }
  const k = board.k;
  const dom = new Map<string, number>();
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const v = fills[r]?.[c];
      dom.set(key(r, c), v == null ? fullMask(k) : 1 << v);
    }
  }
  const snap = new Map(dom);
  type Effect = {
    clue: PanesClue;
    unknowns: number;
    forces: { id: string; color: number }[];
    excluded: { id: string; color: number }[];
    kind: "single" | "exclude" | "last_supplier";
  };
  const effects: Effect[] = [];
  for (const clue of board.clues) {
    const cells = panesTouch(n, clue.r, clue.c);
    const need = listToMask(clue.set);
    const lists = cells.map((id) => maskToList(snap.get(id) ?? 0, k));
    const sup = new Map<string, number>(cells.map((id) => [id, 0]));
    const rec = (i: number, acc: number[]) => {
      if (i === lists.length) {
        let got = 0;
        for (const col of acc) got |= 1 << col;
        if (got === need) {
          for (let t = 0; t < cells.length; t++) sup.set(cells[t]!, (sup.get(cells[t]!) ?? 0) | (1 << acc[t]!));
        }
        return;
      }
      for (const col of lists[i]!) {
        acc.push(col);
        rec(i + 1, acc);
        acc.pop();
      }
    };
    rec(0, []);
    const forces: { id: string; color: number }[] = [];
    const excluded: { id: string; color: number }[] = [];
    let unknowns = 0;
    for (const id of cells) {
      const before = snap.get(id) ?? 0;
      if (maskToList(before, k).length !== 1) unknowns++;
      const after = before & (sup.get(id) ?? 0);
      if (after === before) continue;
      const afterList = maskToList(after, k);
      if (afterList.length === 1 && maskToList(before, k).length !== 1) {
        forces.push({ id, color: afterList[0]! });
      }
      for (let col = 0; col < k; col++) {
        if (before & (1 << col) && !(after & (1 << col))) excluded.push({ id, color: col });
      }
    }
    if (!forces.length && !excluded.length) continue;
    let kind: Effect["kind"] = "exclude";
    if (clue.set.length === 1 && forces.length) kind = "single";
    else if (forces.length) kind = "last_supplier";
    effects.push({ clue, unknowns, forces, excluded, kind });
  }
  const forcing = effects.filter((e) => e.forces.length);
  const pool = forcing.length ? forcing : effects;
  pool.sort((a, b) => a.unknowns - b.unknowns || a.clue.r - b.clue.r || a.clue.c - b.clue.c);
  const best = pool[0];
  if (!best) return { kind: "none", text: "Nothing to deduce yet." };
  const name = colorName(best.kind === "exclude" ? best.excluded[0]!.color : (best.forces[0]?.color ?? best.clue.set[0]!));
  const lower = name.toLowerCase();
  if (best.kind === "single") {
    const [r, c] = parse(best.forces[0]!.id);
    return {
      kind: "single",
      text: `This joint shows only ${lower}, so all its tiles are ${lower}.`,
      joint: { r: best.clue.r, c: best.clue.c },
      color: best.forces[0]!.color,
      cell: { r, c },
    };
  }
  if (best.kind === "last_supplier") {
    const [r, c] = parse(best.forces[0]!.id);
    return {
      kind: "last_supplier",
      text: `This joint still needs ${lower} and only this tile can give it.`,
      joint: { r: best.clue.r, c: best.clue.c },
      color: best.forces[0]!.color,
      cell: { r, c },
    };
  }
  const ex = best.excluded[0]!;
  const [r, c] = parse(ex.id);
  return {
    kind: "exclude",
    text: `${colorName(ex.color)} isn't in this joint, so these tiles can't be ${colorName(ex.color).toLowerCase()}.`,
    joint: { r: best.clue.r, c: best.clue.c },
    color: ex.color,
    cell: { r, c },
  };
}

export function panesPar(tier: string): number {
  return PANES_TIERS[tier]?.parMs ?? 120_000;
}

export function jointState(
  n: number,
  clue: PanesClue,
  fills: (number | null)[][],
): "satisfied" | "broken" | "open" {
  const cells = panesTouch(n, clue.r, clue.c);
  const need = new Set(clue.set);
  const vals: (number | null)[] = cells.map((id) => {
    const [r, c] = parse(id);
    return fills[r]?.[c] ?? null;
  });
  if (vals.some((v) => v != null && !need.has(v))) return "broken";
  if (vals.every((v) => v != null)) {
    const got = new Set(vals as number[]);
    if (got.size === need.size && [...need].every((c) => got.has(c))) return "satisfied";
    return "broken";
  }
  return "open";
}

export function panesRulesMet(board: PanesBoard, fills: (number | null)[][]): boolean {
  for (let r = 0; r < board.n; r++) {
    for (let c = 0; c < board.n; c++) if (fills[r]?.[c] == null) return false;
  }
  return board.clues.every((clue) => jointState(board.n, clue, fills) === "satisfied");
}
