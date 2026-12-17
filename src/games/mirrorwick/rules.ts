export interface Boards {
  room: number[][];
  mirror: number[][];
}

export interface Analysis {
  opt: number;
  states: number;
  dead: number;
  wins: number;
  capped: boolean;
}

const INF = Number.POSITIVE_INFINITY;

export function parseBoard(text: string): number[][] {
  return text.split(",").map((vial) => (vial === "" ? [] : [...vial].map((digit) => Number(digit))));
}

export function parseLevel(line: string): { C: number; n: number; room: number[][]; mirror: number[][] } {
  const [c, n, room, mirror] = line.split("|");
  return { C: Number(c), n: Number(n), room: parseBoard(room ?? ""), mirror: parseBoard(mirror ?? "") };
}

export function pour(board: number[][], i: number, j: number, capacity: number): number[][] | null {
  if (i === j) return null;
  const source = board[i];
  const dest = board[j];
  if (!source || !dest || source.length === 0 || dest.length >= capacity) return null;
  const color = source[source.length - 1]!;
  let run = 1;
  while (run < source.length && source[source.length - 1 - run] === color) run += 1;
  if (dest.length > 0 && dest[dest.length - 1] !== color) return null;
  if (dest.length === 0 && run === source.length) return null;
  const count = Math.min(run, capacity - dest.length);
  const next = board.slice();
  next[i] = source.slice(0, source.length - count);
  const poured = dest.slice();
  for (let n = 0; n < count; n++) poured.push(color);
  next[j] = poured;
  return next;
}

/** One tap pours on both boards. A one-sided legal pour still counts. */
export function move(state: Boards, i: number, j: number, capacity: number): Boards | null {
  const room = pour(state.room, i, j, capacity);
  const mirror = pour(state.mirror, i, j, capacity);
  if (!room && !mirror) return null;
  return { room: room ?? state.room, mirror: mirror ?? state.mirror };
}

export function sortedVial(vial: readonly number[], capacity: number): boolean {
  if (vial.length === 0) return true;
  if (vial.length !== capacity) return false;
  const color = vial[0];
  for (let i = 1; i < vial.length; i++) if (vial[i] !== color) return false;
  return true;
}

export function won(state: Boards, capacity: number): boolean {
  return state.room.every((vial) => sortedVial(vial, capacity)) && state.mirror.every((vial) => sortedVial(vial, capacity));
}

export function sortedCount(board: number[][], capacity: number): number {
  return board.filter((vial) => vial.length === capacity && sortedVial(vial, capacity)).length;
}

/** Sorted colours over the colours in play. Empty vials are not a colour. */
export function colourProgress(boards: number[][][], capacity: number): { sorted: number[]; total: number } {
  const colours = new Set<number>();
  for (const board of boards) {
    for (const vial of board) for (const color of vial) if (color) colours.add(color);
  }
  const sorted = boards.map((board) => {
    let count = 0;
    for (const colour of colours) {
      if (board.some((vial) => vial.length === capacity && vial.every((cell) => cell === colour))) count += 1;
    }
    return count;
  });
  return { sorted, total: colours.size };
}

function key(state: Boards): string {
  return `${encode(state.room)}|${encode(state.mirror)}`;
}

function encode(board: number[][]): string {
  let text = "";
  for (const vial of board) {
    for (const color of vial) text += color;
    text += ",";
  }
  return text;
}

/**
 * Full reachable graph and reverse distances, matching games.py Mirror + core.explore.
 * Wins are not expanded. opt is Infinity when the start cannot reach a win.
 */
export function explore(start: Boards, capacity: number, maxStates = 200_000): Analysis {
  const states: Boards[] = [start];
  const index = new Map<string, number>([[key(start), 0]]);
  const adj: number[][] = [[]];
  const wins: number[] = [];
  const queue = [0];
  let head = 0;
  let capped = false;
  while (head < queue.length) {
    const current = queue[head++]!;
    const state = states[current]!;
    if (won(state, capacity)) {
      wins.push(current);
      continue;
    }
    const edges: number[] = [];
    const vials = state.room.length;
    for (let i = 0; i < vials; i++) {
      for (let j = 0; j < vials; j++) {
        const next = move(state, i, j, capacity);
        if (!next) continue;
        const id = key(next);
        let at = index.get(id);
        if (at === undefined) {
          if (states.length >= maxStates) {
            capped = true;
            continue;
          }
          at = states.length;
          index.set(id, at);
          states.push(next);
          adj.push([]);
          queue.push(at);
        }
        edges.push(at);
      }
    }
    adj[current] = edges;
  }
  const dist = new Array<number>(states.length).fill(INF);
  const rev: number[][] = states.map(() => []);
  for (let from = 0; from < adj.length; from++) {
    for (const to of adj[from] ?? []) rev[to]!.push(from);
  }
  const walk: number[] = [];
  for (const win of wins) {
    dist[win] = 0;
    walk.push(win);
  }
  let cursor = 0;
  while (cursor < walk.length) {
    const node = walk[cursor++]!;
    const next = dist[node]! + 1;
    for (const from of rev[node] ?? []) {
      if (next < dist[from]!) {
        dist[from] = next;
        walk.push(from);
      }
    }
  }
  let dead = 0;
  for (const distance of dist) if (distance === INF) dead += 1;
  return { opt: dist[0] ?? INF, states: states.length, dead, wins: wins.length, capped };
}

export function alive(start: Boards, capacity: number, maxStates = 8_000): boolean {
  const analysis = explore(start, capacity, maxStates);
  if (analysis.capped) return true;
  return analysis.opt < INF;
}
