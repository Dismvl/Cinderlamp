import { PyRandom } from "../core/pyrandom";
import { allCells, key, neigh, parse } from "./grid";

export const UNK = 0;
export const WR = 1;
export const EMP = 2;

export interface Lantern {
  r: number;
  c: number;
  d: number;
}

export interface LanternsGrade {
  rounds: number;
  t2: number;
  lanterns: number;
  unk1: number;
  bent: number;
  score: number;
}

export interface LanternsBoard {
  n: number;
  k: number;
  lanterns: Lantern[];
  sol: [number, number][];
  grade: LanternsGrade;
  attempts: number;
}

interface Tier {
  n: number;
  k: number;
  rules: "T1" | "T2";
  t2: number;
  minL: number;
  minBent: number;
  minUnk1: number;
  rmin: number;
  rmax: number;
  parMs: number;
}

export const LANTERNS_TIERS: Record<string, Tier> = {
  mon: { n: 5, k: 2, rules: "T1", t2: 0, minL: 4, minBent: 1, minUnk1: 0, rmin: 1, rmax: 3, parMs: 45_000 },
  tue: { n: 6, k: 3, rules: "T1", t2: 0, minL: 5, minBent: 1, minUnk1: 4, rmin: 1, rmax: 3, parMs: 60_000 },
  wed: { n: 6, k: 3, rules: "T1", t2: 0, minL: 6, minBent: 2, minUnk1: 5, rmin: 1, rmax: 4, parMs: 75_000 },
  thu: { n: 7, k: 3, rules: "T1", t2: 0, minL: 7, minBent: 2, minUnk1: 6, rmin: 1, rmax: 4, parMs: 90_000 },
  fri: { n: 7, k: 4, rules: "T1", t2: 0, minL: 8, minBent: 3, minUnk1: 7, rmin: 1, rmax: 5, parMs: 110_000 },
  sat: { n: 7, k: 5, rules: "T1", t2: 0, minL: 7, minBent: 3, minUnk1: 11, rmin: 2, rmax: 7, parMs: 130_000 },
  sun: { n: 7, k: 5, rules: "T2", t2: 3, minL: 7, minBent: 4, minUnk1: 6, rmin: 2, rmax: 8, parMs: 150_000 },
  lg1: { n: 8, k: 4, rules: "T1", t2: 0, minL: 9, minBent: 3, minUnk1: 9, rmin: 1, rmax: 6, parMs: 0 },
  lg2: { n: 8, k: 5, rules: "T1", t2: 0, minL: 9, minBent: 3, minUnk1: 14, rmin: 2, rmax: 8, parMs: 0 },
  lg3: { n: 8, k: 5, rules: "T2", t2: 3, minL: 10, minBent: 4, minUnk1: 13, rmin: 2, rmax: 8, parMs: 0 },
};

function maxL(n: number): number {
  return Math.floor((n * n * 2) / 5);
}

export function lanternBfs(n: number, blocked: Set<string>, src: string): Map<string, number> {
  const dist = new Map<string, number>();
  const q: string[] = [];
  const [r, c] = parse(src);
  for (const y of neigh(r, c, n)) {
    if (!blocked.has(y) && !dist.has(y)) {
      dist.set(y, 1);
      q.push(y);
    }
  }
  for (let i = 0; i < q.length; i++) {
    const x = q[i]!;
    const [rr, cc] = parse(x);
    const base = dist.get(x)!;
    for (const y of neigh(rr, cc, n)) {
      if (!blocked.has(y) && !dist.has(y)) {
        dist.set(y, base + 1);
        q.push(y);
      }
    }
  }
  return dist;
}

export function lanternGeometry(n: number, lanterns: Set<string>): boolean {
  const free: string[] = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const id = key(r, c);
      if (!lanterns.has(id)) free.push(id);
    }
  }
  if (!free.length) return false;
  const seen = new Set<string>([free[0]!]);
  const st = [free[0]!];
  while (st.length) {
    const x = st.pop()!;
    const [r, c] = parse(x);
    for (const y of neigh(r, c, n)) {
      if (!lanterns.has(y) && !seen.has(y)) {
        seen.add(y);
        st.push(y);
      }
    }
  }
  if (seen.size !== free.length) return false;
  for (const id of lanterns) {
    const [r, c] = parse(id);
    let ok = false;
    for (const y of neigh(r, c, n)) if (!lanterns.has(y)) ok = true;
    if (!ok) return false;
  }
  return true;
}

function manhattan(a: string, b: string): number {
  const [r1, c1] = parse(a);
  const [r2, c2] = parse(b);
  return Math.abs(r1 - r2) + Math.abs(c1 - c2);
}

function bentOf(lanterns: Map<string, number>, wraiths: string[]): number {
  let n = 0;
  for (const [x, d] of lanterns) {
    let m = Infinity;
    for (const w of wraiths) m = Math.min(m, manhattan(x, w));
    if (d !== m) n++;
  }
  return n;
}

function cluesFor(n: number, ls: string[], wraiths: string[]): Map<string, number> {
  const blocked = new Set(ls);
  const out = new Map<string, number>();
  for (const x of ls) {
    const dist = lanternBfs(n, blocked, x);
    let m = Infinity;
    for (const w of wraiths) {
      const d = dist.get(w);
      if (d == null) return new Map();
      m = Math.min(m, d);
    }
    out.set(x, m);
  }
  return out;
}

interface Model {
  n: number;
  k: number;
  lanterns: Map<string, number>;
  cells: string[];
  legal: boolean;
  dist: Map<string, Map<string, number>>;
  ring: Map<string, string[]>;
  dead: Map<string, string[]>;
}

function modelOf(n: number, k: number, lanterns: Map<string, number>): Model {
  const blocked = new Set(lanterns.keys());
  const cells = allCells(n).filter((id) => !blocked.has(id));
  const legal = lanternGeometry(n, blocked);
  const dist = new Map<string, Map<string, number>>();
  const ring = new Map<string, string[]>();
  const dead = new Map<string, string[]>();
  for (const [x, d] of lanterns) {
    const map = lanternBfs(n, blocked, x);
    dist.set(x, map);
    const rg: string[] = [];
    const dd: string[] = [];
    for (const y of cells) {
      const got = map.get(y);
      if (got === d) rg.push(y);
      else if ((got ?? 1e6) < d) dd.push(y);
    }
    ring.set(x, rg);
    dead.set(x, dd);
  }
  return { n, k, lanterns, cells, legal, dist, ring, dead };
}

function t1(m: Model, st: Record<string, number>, captureUnk: { on: boolean; v: number | null }): { ok: boolean; rounds: number } {
  let rounds = 0;
  const lanterns = [...m.lanterns.keys()];
  while (true) {
    const snap: Record<string, number> = { ...st };
    const upd: Record<string, number> = {};
    for (const x of lanterns) {
      for (const y of m.dead.get(x)!) {
        if (snap[y] === WR) return { ok: false, rounds: rounds + 1 };
        if (snap[y] === UNK) upd[y] = EMP;
      }
    }
    for (const x of lanterns) {
      const ring = m.ring.get(x)!;
      if (ring.some((y) => snap[y] === WR)) continue;
      const u = ring.filter((y) => snap[y] === UNK && upd[y] !== EMP);
      if (!u.length) return { ok: false, rounds: rounds + 1 };
      if (u.length === 1) upd[u[0]!] = WR;
    }
    let w = 0;
    const unknowns: string[] = [];
    for (const y of m.cells) {
      if (snap[y] === WR) w++;
      else if (snap[y] === UNK) unknowns.push(y);
    }
    if (w > m.k || w + unknowns.length < m.k) return { ok: false, rounds: rounds + 1 };
    if (unknowns.length && w === m.k) {
      for (const y of unknowns) if (!(y in upd)) upd[y] = EMP;
    } else if (unknowns.length && w + unknowns.length === m.k) {
      for (const y of unknowns) if (!(y in upd)) upd[y] = WR;
    }
    let changed = false;
    for (const y of Object.keys(upd)) {
      if (st[y] === UNK) {
        st[y] = upd[y]!;
        changed = true;
      }
    }
    if (!changed) return { ok: true, rounds };
    rounds += 1;
    if (rounds === 1 && captureUnk.on) {
      captureUnk.v = m.cells.reduce((n, y) => n + (st[y] === UNK ? 1 : 0), 0);
    }
  }
}

export function lanternsSolve(
  n: number,
  k: number,
  lanterns: Map<string, number> | Lantern[],
  rules: "T1" | "T2" = "T1",
  t2limit = 0,
  seed?: Record<string, number>,
): { solved: boolean; rounds: number; t2: number; unk1: number | null; st: Record<string, number> } {
  const map = lanterns instanceof Map ? lanterns : lanternsToMap(lanterns);
  const m = modelOf(n, k, map);
  if (!m.legal) return { solved: false, rounds: 0, t2: 0, unk1: null, st: {} };
  const st: Record<string, number> = seed ? { ...seed } : {};
  if (!seed) for (const y of m.cells) st[y] = UNK;
  const cap = { on: true, v: null as number | null };
  let step = t1(m, st, cap);
  const unk1 = cap.v;
  let rounds = step.rounds;
  let t2 = 0;
  if (!step.ok) return { solved: false, rounds, t2, unk1, st };
  while (m.cells.some((y) => st[y] === UNK) && rules === "T2" && t2 < t2limit) {
    let prog = false;
    for (const y of m.cells) {
      if (st[y] !== UNK) continue;
      for (const [guess, other] of [
        [WR, EMP],
        [EMP, WR],
      ] as const) {
        const tr = { ...st, [y]: guess };
        if (!t1(m, tr, { on: true, v: null }).ok) {
          st[y] = other;
          prog = true;
          break;
        }
      }
      if (prog) break;
    }
    if (!prog) break;
    t2 += 1;
    step = t1(m, st, cap);
    rounds += step.rounds;
    if (!step.ok) return { solved: false, rounds, t2, unk1, st };
  }
  let solved = m.cells.every((y) => st[y] !== UNK);
  if (solved) {
    const ws = m.cells.filter((y) => st[y] === WR);
    solved =
      ws.length === k &&
      [...m.lanterns.entries()].every(([x, d]) => {
        let best = Infinity;
        const dm = m.dist.get(x)!;
        for (const w of ws) best = Math.min(best, dm.get(w) ?? Infinity);
        return best === d;
      });
  }
  return { solved, rounds, t2, unk1, st };
}

function lanternsToMap(list: Lantern[]): Map<string, number> {
  const sorted = list.slice().sort((a, b) => a.r - b.r || a.c - b.c);
  const map = new Map<string, number>();
  for (const l of sorted) map.set(key(l.r, l.c), l.d);
  return map;
}

function gradeOf(res: { rounds: number; t2: number; unk1: number | null }, nL: number, k: number, bent: number): LanternsGrade {
  const u = res.unk1 || 0;
  return {
    rounds: res.rounds,
    t2: res.t2,
    lanterns: nL,
    unk1: u,
    bent,
    score: u + 4 * res.t2 + k + bent,
  };
}

export function lanternsGenerate(tier: string, seed: number, attempts = 60): LanternsBoard | null {
  const p = LANTERNS_TIERS[tier];
  if (!p) throw new Error(`unknown lanterns tier ${tier}`);
  const rng = new PyRandom(seed);
  const n = p.n;
  const k = p.k;
  const cells = allCells(n);
  const capL = maxL(n);
  for (let a = 0; a < attempts; a++) {
    const wraiths = rng.sample(cells, k);
    const wset = new Set(wraiths);
    const pool = cells.filter((x) => !wset.has(x));
    rng.shuffle(pool);
    let ls: string[] = [];
    let solved = false;
    for (const x of pool) {
      if (ls.length >= capL) break;
      const trial = new Set(ls);
      trial.add(x);
      if (!lanternGeometry(n, trial)) continue;
      ls.push(x);
      if (ls.length >= Math.max(1, p.minL)) {
        const lc = cluesFor(n, ls, wraiths);
        if (lc.size === ls.length && bentOf(lc, wraiths) >= p.minBent && lanternsSolve(n, k, lc, p.rules, p.t2).solved) {
          solved = true;
          break;
        }
      }
    }
    if (!solved) continue;
    const order = ls.slice();
    rng.shuffle(order);
    for (const x of order) {
      if (ls.length <= p.minL) break;
      const t = ls.filter((y) => y !== x);
      if (!t.length || !lanternGeometry(n, new Set(t))) continue;
      const lt = cluesFor(n, t, wraiths);
      if (lt.size !== t.length) continue;
      if (bentOf(lt, wraiths) < p.minBent) continue;
      if (lanternsSolve(n, k, lt, p.rules, p.t2).solved) ls = t;
    }
    const L = cluesFor(n, ls, wraiths);
    const res = lanternsSolve(n, k, L, p.rules, p.t2);
    if (!res.solved) continue;
    if (p.rules === "T2" && res.t2 === 0) continue;
    const bt = bentOf(L, wraiths);
    if ((res.unk1 || 0) < p.minUnk1) continue;
    if (p.rmin <= res.rounds && res.rounds <= p.rmax) {
      const lanterns: Lantern[] = [...L.entries()]
        .map(([id, d]) => {
          const [r, c] = parse(id);
          return { r, c, d };
        })
        .sort((a, b) => a.r - b.r || a.c - b.c);
      const sol = wraiths
        .map((id) => parse(id) as [number, number])
        .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      return { n, k, lanterns, sol, grade: gradeOf(res, L.size, k, bt), attempts: a + 1 };
    }
  }
  return null;
}

export function lanternsCount(board: Pick<LanternsBoard, "n" | "k" | "lanterns">, cap = 2): number {
  const map = lanternsToMap(board.lanterns);
  const m = modelOf(board.n, board.k, map);
  if (!m.legal) return 0;
  const idx = m.cells;
  let found = 0;
  const limit = cap === 0 ? Infinity : cap;
  const choose = (start: number, left: number, acc: string[]) => {
    if (found >= limit) return;
    if (left === 0) {
      let ok = true;
      for (const [x, d] of m.lanterns) {
        const dm = m.dist.get(x)!;
        let best = Infinity;
        for (const w of acc) best = Math.min(best, dm.get(w) ?? Infinity);
        if (best !== d) {
          ok = false;
          break;
        }
      }
      if (ok) found++;
      return;
    }
    for (let i = start; i <= idx.length - left; i++) {
      acc.push(idx[i]!);
      choose(i + 1, left - 1, acc);
      acc.pop();
      if (found >= limit) return;
    }
  };
  choose(0, board.k, []);
  return found;
}

export function lanternsValidate(board: LanternsBoard, tier: string): {
  legal: boolean;
  unique: boolean;
  noguess: boolean;
  inBand: boolean;
  grade: LanternsGrade;
} {
  const p = LANTERNS_TIERS[tier];
  if (!p) throw new Error(`unknown lanterns tier ${tier}`);
  const map = lanternsToMap(board.lanterns);
  const m = modelOf(board.n, board.k, map);
  const res = lanternsSolve(board.n, board.k, map, p.rules, p.t2);
  const ws = board.sol.map(([r, c]) => key(r, c));
  const g = gradeOf(res, board.lanterns.length, board.k, bentOf(map, ws));
  const unique = m.legal && lanternsCount(board, 2) === 1;
  return {
    legal: m.legal,
    unique,
    noguess: res.solved,
    inBand: p.rmin <= res.rounds && res.rounds <= p.rmax && (res.unk1 || 0) >= p.minUnk1,
    grade: g,
  };
}

export function lanternsPar(tier: string): number {
  return LANTERNS_TIERS[tier]?.parMs ?? 90_000;
}

export interface LanternsHint {
  kind: "wrong" | "dead" | "ring" | "count" | "trial" | "none";
  text: string;
  lantern?: { r: number; c: number };
  cell?: { r: number; c: number };
  place?: "wraith" | "empty";
}

/** Player grid: null empty, "w" wisp, "x" mark. */
export function lanternsHint(
  board: LanternsBoard,
  grid: ("w" | "x" | null)[][],
): LanternsHint {
  const sol = new Set(board.sol.map(([r, c]) => key(r, c)));
  const map = lanternsToMap(board.lanterns);
  const m = modelOf(board.n, board.k, map);
  for (const y of m.cells) {
    const [r, c] = parse(y);
    const v = grid[r]?.[c] ?? null;
    if (v === "w" && !sol.has(y)) return { kind: "wrong", text: "Something's off: run Check." };
    if (v === "x" && sol.has(y)) return { kind: "wrong", text: "Something's off: run Check." };
  }
  const st: Record<string, number> = {};
  for (const y of m.cells) st[y] = grid[parse(y)[0]]?.[parse(y)[1]] === "w" ? WR : UNK;
  const before = { ...st };
  const step = t1(m, st, { on: true, v: null });
  if (!step.ok && step.rounds === 0) return { kind: "none", text: "Something's off: run Check." };
  const changed: string[] = [];
  for (const y of m.cells) if (before[y] !== st[y]) changed.push(y);
  if (!changed.length) {
    const tier = Object.entries(LANTERNS_TIERS).find(([, t]) => t.n === board.n && t.k === board.k);
    if (tier && tier[1].rules === "T2") {
      return {
        kind: "trial",
        text: "If a wisp were here, a lantern would have nowhere left for its own.",
      };
    }
    return { kind: "none", text: "Nothing to deduce yet." };
  }
  for (const [id, d] of m.lanterns) {
    const hit = m.dead.get(id)!.find((y) => before[y] === UNK && st[y] === EMP);
    if (hit) {
      const [r, c] = parse(id);
      const [cr, cc] = parse(hit);
      return {
        kind: "dead",
        text: `Nothing can be closer than ${d} to this lantern, so these cells are empty.`,
        lantern: { r, c },
        cell: { r: cr, c: cc },
        place: "empty",
      };
    }
  }
  for (const [id] of m.lanterns) {
    const hit = m.ring.get(id)!.find((y) => before[y] === UNK && st[y] === WR);
    if (hit) {
      const [r, c] = parse(id);
      const [cr, cc] = parse(hit);
      return {
        kind: "ring",
        text: "Only one cell on this lantern's ring is still open; the wisp is there.",
        lantern: { r, c },
        cell: { r: cr, c: cc },
        place: "wraith",
      };
    }
  }
  const [cr, cc] = parse(changed[0]!);
  const place = st[changed[0]!] === WR ? "wraith" : "empty";
  const placed = m.cells.filter((y) => before[y] === WR).length;
  return {
    kind: "count",
    text:
      place === "empty"
        ? `All ${board.k} wisps are placed; everything else is empty.`
        : `${board.k - placed} wisps are still to place, and only that many cells are open.`,
    cell: { r: cr, c: cc },
    place,
  };
}

export function lanternsSatisfied(board: LanternsBoard, grid: ("w" | "x" | null)[][]): boolean {
  const placed: string[] = [];
  for (let r = 0; r < board.n; r++) {
    for (let c = 0; c < board.n; c++) if (grid[r]?.[c] === "w") placed.push(key(r, c));
  }
  if (placed.length !== board.k) return false;
  const map = lanternsToMap(board.lanterns);
  const blocked = new Set(map.keys());
  for (const [id, d] of map) {
    const dist = lanternBfs(board.n, blocked, id);
    let best = Infinity;
    for (const w of placed) best = Math.min(best, dist.get(w) ?? Infinity);
    if (best !== d) return false;
  }
  return true;
}
