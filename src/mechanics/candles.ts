import { PyRandom } from "../core/pyrandom";

const NAMES = "ABCDEFGH";

export interface CandleClue {
  t: "outBefore" | "litBefore" | "litAt" | "darkAt";
  a: string;
  b?: string;
  h?: number;
}

export interface CandleSpec {
  id: string;
  len: number;
}

export interface CandlesGrade {
  rounds: number;
  t2: number;
  clues: number;
  candles: number;
  score: number;
}

export interface CandlesBoard {
  hours: number;
  candles: CandleSpec[];
  profile: number[];
  clues: CandleClue[];
  sol: Record<string, number>;
  grade: CandlesGrade;
  attempts: number;
}

interface Tier {
  hours: number;
  n: number;
  maxlen: number;
  rules: "T1" | "T2";
  t2: number;
  rmin: number;
  rmax: number;
  maxClues: number;
  minClues: number;
  parMs: number;
}

export const CANDLES_TIERS: Record<string, Tier> = {
  mon: { hours: 5, n: 3, maxlen: 4, rules: "T1", t2: 0, rmin: 1, rmax: 3, maxClues: 2, minClues: 1, parMs: 40_000 },
  tue: { hours: 6, n: 4, maxlen: 5, rules: "T1", t2: 0, rmin: 1, rmax: 3, maxClues: 2, minClues: 1, parMs: 50_000 },
  wed: { hours: 6, n: 4, maxlen: 6, rules: "T1", t2: 0, rmin: 2, rmax: 4, maxClues: 3, minClues: 2, parMs: 60_000 },
  thu: { hours: 7, n: 5, maxlen: 6, rules: "T1", t2: 0, rmin: 2, rmax: 5, maxClues: 3, minClues: 2, parMs: 70_000 },
  fri: { hours: 7, n: 5, maxlen: 7, rules: "T1", t2: 0, rmin: 3, rmax: 6, maxClues: 3, minClues: 2, parMs: 80_000 },
  sat: { hours: 7, n: 6, maxlen: 7, rules: "T1", t2: 0, rmin: 4, rmax: 7, maxClues: 3, minClues: 2, parMs: 100_000 },
  sun: { hours: 7, n: 6, maxlen: 7, rules: "T2", t2: 3, rmin: 4, rmax: 9, maxClues: 3, minClues: 2, parMs: 120_000 },
  lg1: { hours: 8, n: 6, maxlen: 7, rules: "T1", t2: 0, rmin: 4, rmax: 7, maxClues: 3, minClues: 2, parMs: 0 },
  lg2: { hours: 9, n: 6, maxlen: 8, rules: "T1", t2: 0, rmin: 5, rmax: 8, maxClues: 4, minClues: 2, parMs: 0 },
  lg3: { hours: 10, n: 6, maxlen: 8, rules: "T2", t2: 3, rmin: 4, rmax: 9, maxClues: 4, minClues: 3, parMs: 0 },
};

function clueKey(c: CandleClue): string {
  return `${c.t}|${c.a}|${c.b ?? ""}|${c.h ?? ""}`;
}

export function clueOk(c: CandleClue, starts: Record<string, number>, lens: Record<string, number>): boolean {
  if (c.t === "outBefore") return starts[c.a]! + lens[c.a]! - 1 < starts[c.b!]!;
  if (c.t === "litBefore") return starts[c.a]! < starts[c.b!]!;
  if (c.t === "litAt") return starts[c.a]! <= c.h! && c.h! < starts[c.a]! + lens[c.a]!;
  if (c.t === "darkAt") return !(starts[c.a]! <= c.h! && c.h! < starts[c.a]! + lens[c.a]!);
  return false;
}

function covers(len: number, start: number, hour: number): boolean {
  return start <= hour && hour < start + len;
}

function copyDom(dom: Map<string, Set<number>>): Map<string, Set<number>> {
  const out = new Map<string, Set<number>>();
  for (const [a, d] of dom) out.set(a, new Set(d));
  return out;
}

function sameSet(a: Set<number>, b: Set<number>): boolean {
  if (a.size !== b.size) return false;
  for (const x of a) if (!b.has(x)) return false;
  return true;
}

export function candlesT1(
  hours: number,
  lens: Record<string, number>,
  names: string[],
  profile: number[],
  clues: CandleClue[],
  dom: Map<string, Set<number>>,
): { ok: boolean; rounds: number } {
  let rounds = 0;
  while (true) {
    let changed = false;
    const snap = copyDom(dom);
    for (let h = 0; h < hours; h++) {
      const sure: string[] = [];
      const poss: string[] = [];
      for (const a of names) {
        const opts = [...snap.get(a)!];
        if (opts.every((x) => covers(lens[a]!, x, h))) sure.push(a);
        if (opts.some((x) => covers(lens[a]!, x, h))) poss.push(a);
      }
      const need = profile[h]!;
      if (sure.length > need || poss.length < need) return { ok: false, rounds: rounds + 1 };
      if (sure.length === need) {
        const sureSet = new Set(sure);
        for (const a of poss) {
          if (sureSet.has(a)) continue;
          const nd = new Set([...dom.get(a)!].filter((x) => !covers(lens[a]!, x, h)));
          if (!sameSet(nd, dom.get(a)!)) {
            dom.set(a, nd);
            changed = true;
          }
        }
      }
      if (poss.length === need) {
        for (const a of poss) {
          const nd = new Set([...dom.get(a)!].filter((x) => covers(lens[a]!, x, h)));
          if (!sameSet(nd, dom.get(a)!)) {
            dom.set(a, nd);
            changed = true;
          }
        }
      }
    }
    for (const c of clues) {
      if (c.t === "litAt" || c.t === "darkAt") {
        const a = c.a;
        const nd = new Set([...dom.get(a)!].filter((x) => clueOk(c, { [a]: x }, lens)));
        if (!sameSet(nd, dom.get(a)!)) {
          dom.set(a, nd);
          changed = true;
        }
      } else {
        const a = c.a;
        const b = c.b!;
        const na = new Set(
          [...dom.get(a)!].filter((x) => [...dom.get(b)!].some((y) => clueOk(c, { [a]: x, [b]: y }, lens))),
        );
        const nb = new Set([...dom.get(b)!].filter((y) => [...na].some((x) => clueOk(c, { [a]: x, [b]: y }, lens))));
        if (!sameSet(na, dom.get(a)!) || !sameSet(nb, dom.get(b)!)) {
          dom.set(a, na);
          dom.set(b, nb);
          changed = true;
        }
      }
    }
    for (const d of dom.values()) if (!d.size) return { ok: false, rounds: rounds + 1 };
    if (!changed) return { ok: true, rounds };
    rounds += 1;
  }
}

function lensOf(candles: CandleSpec[]): Record<string, number> {
  const lens: Record<string, number> = {};
  for (const c of candles) lens[c.id] = c.len;
  return lens;
}

export function candlesSolve(
  board: Pick<CandlesBoard, "hours" | "candles" | "profile" | "clues">,
  rules: "T1" | "T2" = "T1",
  t2limit = 0,
  seed?: Map<string, Set<number>>,
): { solved: boolean; rounds: number; t2: number; dom: Map<string, Set<number>> } {
  const lens = lensOf(board.candles);
  const names = board.candles.map((c) => c.id).slice().sort();
  const dom =
    seed ??
    new Map(
      names.map((a) => [a, new Set(Array.from({ length: board.hours - lens[a]! + 1 }, (_, i) => i))]),
    );
  let step = candlesT1(board.hours, lens, names, board.profile, board.clues, dom);
  let rounds = step.rounds;
  let t2 = 0;
  if (!step.ok) return { solved: false, rounds, t2, dom };
  while ([...dom.values()].some((d) => d.size > 1) && rules === "T2" && t2 < t2limit) {
    let prog = false;
    for (const a of names) {
      if (dom.get(a)!.size < 2) continue;
      for (const x of [...dom.get(a)!].sort((p, q) => p - q)) {
        const tr = copyDom(dom);
        tr.set(a, new Set([x]));
        if (!candlesT1(board.hours, lens, names, board.profile, board.clues, tr).ok) {
          dom.get(a)!.delete(x);
          prog = true;
          break;
        }
      }
      if (prog) break;
    }
    if (!prog) break;
    t2 += 1;
    step = candlesT1(board.hours, lens, names, board.profile, board.clues, dom);
    rounds += step.rounds;
    if (!step.ok) return { solved: false, rounds, t2, dom };
  }
  let solved = [...dom.values()].every((d) => d.size === 1);
  if (solved) {
    const st: Record<string, number> = {};
    for (const a of names) st[a] = [...dom.get(a)!][0]!;
    solved = candlesCheck(board, st);
  }
  return { solved, rounds, t2, dom };
}

export function candlesCheck(
  board: Pick<CandlesBoard, "hours" | "candles" | "profile" | "clues">,
  starts: Record<string, number>,
): boolean {
  const lens = lensOf(board.candles);
  const cnt = Array(board.hours).fill(0);
  for (const a of Object.keys(lens)) {
    for (let h = starts[a]!; h < starts[a]! + lens[a]!; h++) cnt[h]++;
  }
  if (cnt.some((v, i) => v !== board.profile[i])) return false;
  return board.clues.every((c) => clueOk(c, starts, lens));
}

function gradeOf(res: { rounds: number; t2: number }, ncl: number, n: number): CandlesGrade {
  return { rounds: res.rounds, t2: res.t2, clues: ncl, candles: n, score: res.rounds + 4 * res.t2 + n };
}

export function candlesGenerate(tier: string, seed: number, attempts = 60): CandlesBoard | null {
  const p = CANDLES_TIERS[tier];
  if (!p) throw new Error(`unknown candles tier ${tier}`);
  const rng = new PyRandom(seed);
  const hours = p.hours;
  const n = p.n;
  const names = NAMES.slice(0, n).split("");
  for (let a = 0; a < attempts; a++) {
    const drawn = rng.sample(
      Array.from({ length: p.maxlen }, (_, i) => i + 1),
      n,
    );
    const lengths = drawn.slice().sort((x, y) => x - y);
    const lens: Record<string, number> = {};
    names.forEach((name, i) => {
      lens[name] = lengths[i]!;
    });
    const starts: Record<string, number> = {};
    for (const name of names) starts[name] = rng.randrange(hours - lens[name]! + 1);
    const profile = Array(hours).fill(0);
    for (const name of names) {
      for (let h = starts[name]!; h < starts[name]! + lens[name]!; h++) profile[h]++;
    }
    const pool: CandleClue[] = [];
    for (const x of names) {
      for (let h = 0; h < hours; h++) {
        if (starts[x]! <= h && h < starts[x]! + lens[x]!) pool.push({ t: "litAt", a: x, h });
        else pool.push({ t: "darkAt", a: x, h });
      }
      for (const y of names) {
        if (x === y) continue;
        if (starts[x]! + lens[x]! - 1 < starts[y]!) pool.push({ t: "outBefore", a: x, b: y });
        if (starts[x]! < starts[y]!) pool.push({ t: "litBefore", a: x, b: y });
      }
    }
    rng.shuffle(pool);
    pool.sort((c1, c2) => (c1.t === "darkAt" ? 1 : 0) - (c2.t === "darkAt" ? 1 : 0));
    const candles = names.map((id) => ({ id, len: lens[id]! }));
    let cl: CandleClue[] = [];
    while (!candlesSolve({ hours, candles, profile, clues: cl }, p.rules, p.t2).solved) {
      if (!pool.length) break;
      cl.push(pool.shift()!);
    }
    for (const c of cl.slice()) {
      const t = cl.filter((x) => clueKey(x) !== clueKey(c));
      if (candlesSolve({ hours, candles, profile, clues: t }, p.rules, p.t2).solved) cl = t;
    }
    const res = candlesSolve({ hours, candles, profile, clues: cl }, p.rules, p.t2);
    if (!res.solved) continue;
    if (p.rules === "T2" && res.t2 === 0) continue;
    if (cl.length > p.maxClues || cl.length < p.minClues) continue;
    const kinds = new Set(cl.map((c) => (c.t === "outBefore" || c.t === "litBefore" ? "order" : "hour")));
    if (cl.length >= 2 && kinds.size < 2) continue;
    if (!(p.rmin <= res.rounds && res.rounds <= p.rmax)) continue;
    return {
      hours,
      candles,
      profile,
      clues: cl,
      sol: starts,
      grade: gradeOf(res, cl.length, n),
      attempts: a + 1,
    };
  }
  return null;
}

export function candlesCount(board: Pick<CandlesBoard, "hours" | "candles" | "profile" | "clues">, cap = 2): number {
  const lens = lensOf(board.candles);
  const names = board.candles.map((c) => c.id).slice().sort();
  const ranges = names.map((a) => board.hours - lens[a]! + 1);
  let found = 0;
  const limit = cap === 0 ? Infinity : cap;
  const rec = (i: number, acc: number[]) => {
    if (found >= limit) return;
    if (i === names.length) {
      const st: Record<string, number> = {};
      names.forEach((a, idx) => {
        st[a] = acc[idx]!;
      });
      if (candlesCheck(board, st)) found++;
      return;
    }
    for (let s = 0; s < ranges[i]!; s++) {
      acc.push(s);
      rec(i + 1, acc);
      acc.pop();
    }
  };
  rec(0, []);
  return found;
}

export function candlesValidate(board: CandlesBoard, tier: string): {
  unique: boolean;
  noguess: boolean;
  inBand: boolean;
  grade: CandlesGrade;
} {
  const p = CANDLES_TIERS[tier];
  if (!p) throw new Error(`unknown candles tier ${tier}`);
  const res = candlesSolve(board, p.rules, p.t2);
  return {
    unique: candlesCount(board, 2) === 1,
    noguess: res.solved,
    inBand: p.rmin <= res.rounds && res.rounds <= p.rmax,
    grade: gradeOf(res, board.clues.length, board.candles.length),
  };
}

export function candlesPar(tier: string): number {
  return CANDLES_TIERS[tier]?.parMs ?? 70_000;
}

export interface CandlesHint {
  kind: "wrong" | "saturated" | "must" | "clue" | "none";
  text: string;
  hour?: number;
  clueIndex?: number;
  candle?: string;
  start?: number;
}

export function candlesHint(board: CandlesBoard, placed: Record<string, number | null>): CandlesHint {
  for (const c of board.candles) {
    const v = placed[c.id];
    if (v != null && v !== board.sol[c.id]) return { kind: "wrong", text: "Something's off: run Check." };
  }
  const lens = lensOf(board.candles);
  const names = board.candles.map((c) => c.id).slice().sort();
  const dom = new Map<string, Set<number>>();
  for (const a of names) {
    const v = placed[a];
    dom.set(a, v == null ? new Set(Array.from({ length: board.hours - lens[a]! + 1 }, (_, i) => i)) : new Set([v]));
  }
  const snap = copyDom(dom);
  for (let h = 0; h < board.hours; h++) {
    const sure: string[] = [];
    const poss: string[] = [];
    for (const a of names) {
      const opts = [...snap.get(a)!];
      if (opts.every((x) => covers(lens[a]!, x, h))) sure.push(a);
      if (opts.some((x) => covers(lens[a]!, x, h))) poss.push(a);
    }
    const need = board.profile[h]!;
    if (sure.length === need) {
      const sureSet = new Set(sure);
      for (const a of poss) {
        if (sureSet.has(a)) continue;
        const before = dom.get(a)!;
        const nd = new Set([...before].filter((x) => !covers(lens[a]!, x, h)));
        if (!sameSet(nd, before)) {
          const display = h + 1;
          return {
            kind: "saturated",
            text: `Hour ${display} already has its ${need} flames from candles that must burn then, so ${a} can't burn at hour ${display}.`,
            hour: h,
            candle: a,
            start: nd.size === 1 ? [...nd][0] : undefined,
          };
        }
      }
    }
    if (poss.length === need) {
      for (const a of poss) {
        const before = dom.get(a)!;
        const nd = new Set([...before].filter((x) => covers(lens[a]!, x, h)));
        if (!sameSet(nd, before) && nd.size === 1) {
          const word = need === 2 ? "both" : "they";
          return {
            kind: "must",
            text: `Only ${poss.length} candles can reach hour ${h + 1} and it needs ${need}, so ${word} burn then.`,
            hour: h,
            candle: a,
            start: [...nd][0],
          };
        }
      }
    }
  }
  for (let i = 0; i < board.clues.length; i++) {
    const c = board.clues[i]!;
    if (c.t === "litAt" || c.t === "darkAt") {
      const before = dom.get(c.a)!;
      const nd = new Set([...before].filter((x) => clueOk(c, { [c.a]: x }, lens)));
      if (!sameSet(nd, before)) {
        const display = (c.h ?? 0) + 1;
        const text =
          c.t === "litAt"
            ? `${c.a} is burning at hour ${display}.`
            : `${c.a} is dark at hour ${display}.`;
        return { kind: "clue", text, clueIndex: i, candle: c.a, start: nd.size === 1 ? [...nd][0] : undefined };
      }
    } else {
      const a = c.a;
      const b = c.b!;
      const na = new Set([...dom.get(a)!].filter((x) => [...dom.get(b)!].some((y) => clueOk(c, { [a]: x, [b]: y }, lens))));
      if (!sameSet(na, dom.get(a)!)) {
        const latest = Math.max(...na);
        const phrase = c.t === "litBefore" ? `${a} must be lit before ${b}` : `${a} burns out before ${b} is lit`;
        return {
          kind: "clue",
          text: `${phrase}, so ${a} can't start after hour ${latest + 1}.`,
          clueIndex: i,
          candle: a,
          start: na.size === 1 ? [...na][0] : undefined,
        };
      }
    }
  }
  return { kind: "none", text: "Nothing to deduce yet." };
}
