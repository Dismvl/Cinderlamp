import { EMBER } from "./config";

export type Dir = "left" | "right" | "up" | "down";

export interface Tile {
  id: number;
  value: number;
  r: number;
  c: number;
  merged?: boolean;
  spawned?: boolean;
}

interface Snapshot {
  tiles: Tile[];
  score: number;
  maxTile: number;
  rng: number;
  nextId: number;
  won: boolean;
}

export interface EmberRun {
  mode: "daily" | "endless";
  date: string | null;
  seed: number;
  target: number | null;
  rng: number;
  nextId: number;
  tiles: Tile[];
  score: number;
  maxTile: number;
  undosUsed: number;
  pure: boolean;
  over: boolean;
  won: boolean;
  credited: boolean;
  undo: Snapshot | null;
}

export interface SlideLine {
  line: number[];
  score: number;
  merges: number;
}

/** One merge per tile per move. [2,2,2,2] becomes [4,4,0,0]. [4,4,8,8] becomes [8,16,0,0]. */
export function slideLine(line: readonly number[]): SlideLine {
  const tiles = line.filter((value) => value > 0);
  const out: number[] = [];
  let score = 0;
  let merges = 0;
  for (let i = 0; i < tiles.length; i++) {
    const value = tiles[i]!;
    if (i + 1 < tiles.length && tiles[i + 1] === value) {
      const merged = value * 2;
      out.push(merged);
      score += merged;
      merges += 1;
      i += 1;
    } else {
      out.push(value);
    }
  }
  while (out.length < line.length) out.push(0);
  return { line: out, score, merges };
}

export function nextUnit(state: number): { state: number; unit: number } {
  let a = state >>> 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const unit = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { state: a >>> 0, unit };
}

export function gridOf(run: Pick<EmberRun, "tiles">): number[][] {
  const grid = Array.from({ length: EMBER.size }, () => Array.from({ length: EMBER.size }, () => 0));
  for (const tile of run.tiles) {
    const row = grid[tile.r];
    if (row) row[tile.c] = tile.value;
  }
  return grid;
}

export function startEmber(opts: { mode: "daily" | "endless"; seed: number; date?: string | null; target?: number | null }): EmberRun {
  const seed = opts.seed >>> 0 || 1;
  let run: EmberRun = {
    mode: opts.mode,
    date: opts.date ?? null,
    seed,
    target: opts.target ?? null,
    rng: seed,
    nextId: 1,
    tiles: [],
    score: 0,
    maxTile: 0,
    undosUsed: 0,
    pure: true,
    over: false,
    won: false,
    credited: false,
    undo: null,
  };
  run = placeSpawn(run);
  run = placeSpawn(run);
  return { ...run, undo: null, over: !hasMove(run.tiles) };
}

export function runFromGrid(grid: number[][], extra: Partial<EmberRun> = {}): EmberRun {
  const tiles: Tile[] = [];
  let nextId = 1;
  let maxTile = 0;
  grid.forEach((row, r) => {
    row.forEach((value, c) => {
      if (value <= 0) return;
      tiles.push({ id: nextId++, value, r, c });
      if (value > maxTile) maxTile = value;
    });
  });
  const run: EmberRun = {
    mode: "endless",
    date: null,
    seed: 1,
    target: null,
    rng: 1,
    nextId,
    tiles,
    score: 0,
    maxTile,
    undosUsed: 0,
    pure: true,
    over: !hasMove(tiles),
    won: false,
    credited: false,
    undo: null,
    ...extra,
  };
  if (!extra.tiles) run.tiles = tiles;
  return run;
}

export function moveEmber(run: EmberRun, dir: Dir): EmberRun {
  if (run.over) return run;
  const slid = slideTiles(run.tiles, dir, run.nextId);
  if (!slid.moved) return run;
  const undo: Snapshot = {
    tiles: run.tiles.map(plain),
    score: run.score,
    maxTile: run.maxTile,
    rng: run.rng,
    nextId: run.nextId,
    won: run.won,
  };
  const placed = placeSpawn({ ...run, tiles: slid.tiles, nextId: slid.nextId, score: run.score + slid.score });
  const maxTile = placed.tiles.reduce((max, tile) => Math.max(max, tile.value), run.maxTile);
  const won = run.won || (run.target != null && maxTile >= run.target);
  return {
    ...placed,
    maxTile,
    won,
    over: !hasMove(placed.tiles),
    undo,
  };
}

export function undoEmber(run: EmberRun): EmberRun {
  if (!run.undo) return run;
  const restored = run.undo;
  return {
    ...run,
    tiles: restored.tiles.map(plain),
    score: restored.score,
    maxTile: restored.maxTile,
    rng: restored.rng,
    nextId: restored.nextId,
    won: restored.won,
    over: !hasMove(restored.tiles),
    undosUsed: run.undosUsed + 1,
    pure: false,
    undo: null,
  };
}

export function hasMove(tiles: readonly Tile[]): boolean {
  return (["left", "right", "up", "down"] as const).some((dir) => slideTiles(tiles, dir, 1).moved);
}

function placeSpawn(run: EmberRun): EmberRun {
  const empty = empties(run.tiles);
  if (!empty.length) return run;
  const cellRoll = nextUnit(run.rng);
  const valueRoll = nextUnit(cellRoll.state);
  const spot = empty[Math.floor(cellRoll.unit * empty.length)]!;
  const value = valueRoll.unit < EMBER.spawnTwoChance ? 2 : 4;
  const tile: Tile = { id: run.nextId, value, r: spot.r, c: spot.c, spawned: true };
  return { ...run, rng: valueRoll.state, nextId: run.nextId + 1, tiles: [...run.tiles.map(keepMerge), tile] };
}

function empties(tiles: readonly Tile[]): { r: number; c: number }[] {
  const taken = new Set(tiles.map((tile) => tile.r * EMBER.size + tile.c));
  const spots: { r: number; c: number }[] = [];
  for (let r = 0; r < EMBER.size; r++) {
    for (let c = 0; c < EMBER.size; c++) {
      if (!taken.has(r * EMBER.size + c)) spots.push({ r, c });
    }
  }
  return spots;
}

function slideTiles(tiles: readonly Tile[], dir: Dir, nextId: number): { tiles: Tile[]; nextId: number; score: number; merges: number; moved: boolean } {
  const horizontal = dir === "left" || dir === "right";
  const forward = dir === "left" || dir === "up";
  const out: Tile[] = [];
  let score = 0;
  let merges = 0;
  let id = nextId;
  for (let index = 0; index < EMBER.size; index++) {
    const line = tiles
      .filter((tile) => (horizontal ? tile.r : tile.c) === index)
      .sort((a, b) => (horizontal ? a.c - b.c : a.r - b.r));
    const ordered = forward ? line : [...line].reverse();
    const collapsed: Tile[] = [];
    for (let i = 0; i < ordered.length; i++) {
      const current = ordered[i]!;
      const next = ordered[i + 1];
      if (next && next.value === current.value) {
        collapsed.push({ id: id++, value: current.value * 2, r: 0, c: 0, merged: true });
        score += current.value * 2;
        merges += 1;
        i += 1;
      } else {
        collapsed.push(clearFlags(current));
      }
    }
    collapsed.forEach((tile, offset) => {
      const at = forward ? offset : EMBER.size - 1 - offset;
      out.push(horizontal ? { ...tile, r: index, c: at } : { ...tile, r: at, c: index });
    });
  }
  const moved = signature(tiles) !== signature(out);
  return { tiles: out, nextId: id, score, merges, moved };
}

function signature(tiles: readonly Tile[]): string {
  return [...tiles].map((tile) => `${tile.r},${tile.c},${tile.value}`).sort().join("|");
}

function plain(tile: Tile): Tile {
  return { id: tile.id, value: tile.value, r: tile.r, c: tile.c };
}

function clearFlags(tile: Tile): Tile {
  return plain(tile);
}

function keepMerge(tile: Tile): Tile {
  return tile.merged ? { ...plain(tile), merged: true } : plain(tile);
}

export function asRun(value: unknown): EmberRun | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<EmberRun>;
  if (!Array.isArray(row.tiles) || typeof row.rng !== "number" || typeof row.score !== "number") return null;
  if (row.mode !== "daily" && row.mode !== "endless") return null;
  return row as EmberRun;
}
