export interface Edit {
  item: string;
  state: string;
  t: number;
}

export interface Change {
  item: string;
  from: string;
  to: string;
  t: number;
}

const MOON_RANK: Record<string, number> = { "💡": 0, "🌒": 1, "🌗": 2, "🌕": 3 };

export function moonFor(changes: number): string {
  if (changes <= 0) return "🌕";
  if (changes === 1) return "🌗";
  return "🌒";
}

/**
 * Group edits that land within 1s of the previous edit on the same item.
 * The group's committed state is its last state. Called at solve, pause, or leave,
 * so the trailing group is committed even if the window has not fully elapsed.
 * A change is a commit from a non-empty state to a different state.
 */
export function settle(edits: Edit[]): { changes: Change[] } {
  const byItem = new Map<string, Edit[]>();
  for (const edit of edits) {
    const list = byItem.get(edit.item) ?? [];
    list.push(edit);
    byItem.set(edit.item, list);
  }
  const changes: Change[] = [];
  for (const [item, list] of byItem) {
    let committed = "";
    let i = 0;
    while (i < list.length) {
      let j = i;
      let lastT = list[i]!.t;
      while (j + 1 < list.length && list[j + 1]!.t - lastT < 1000) {
        j++;
        lastT = list[j]!.t;
      }
      const state = list[j]!.state;
      if (committed !== "" && committed !== state) {
        changes.push({ item, from: committed, to: state, t: lastT });
      }
      committed = state;
      i = j + 1;
    }
  }
  return { changes };
}

export function panesMoons(rows: number, cols: number, edits: Edit[], locked: string[]): string[] {
  const { changes } = settle(edits);
  const locks = new Set(locked);
  const moons: string[] = [];
  for (let r = 0; r < rows; r++) {
    let reveal = false;
    let n = 0;
    for (let c = 0; c < cols; c++) {
      const id = `${r},${c}`;
      if (locks.has(id)) reveal = true;
      n += changes.filter((ch) => ch.item === id).length;
    }
    moons.push(reveal ? "💡" : moonFor(n));
  }
  return moons;
}

export function lanternMoons(k: number, edits: Edit[], locked: string[]): string[] {
  const { changes } = settle(edits);
  const locks = new Set(locked);
  const removals = changes.filter((ch) => !locks.has(ch.item) && ch.from !== "" && ch.to === "").length;
  const kp = Math.max(0, k - locked.length);
  const counts: number[] = [];
  for (let i = 0; i < kp; i++) {
    counts.push(Math.floor(removals / kp) + (i < removals % kp ? 1 : 0));
  }
  const moons = [...locked.map(() => "💡"), ...counts.map(moonFor)];
  return moons.slice().sort((a, b) => (MOON_RANK[a] ?? 9) - (MOON_RANK[b] ?? 9));
}

export function candleMoons(ids: string[], edits: Edit[], locked: string[]): string[] {
  const { changes } = settle(edits);
  const locks = new Set(locked);
  return ids.map((id) => {
    if (locks.has(id)) return "💡";
    return moonFor(changes.filter((ch) => ch.item === id).length);
  });
}

export interface ShareRow {
  icon: string;
  label: string;
  moons: string[];
}

export interface ShareInput {
  product: string;
  number: number;
  dateLabel: string;
  rows: ShareRow[];
  streak: number;
  hints: number;
  showTime: boolean;
  totalMs: number;
}

export function formatClock(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

export function shareText(input: ShareInput): string {
  const lines = [`${input.product} #${input.number} · ${input.dateLabel}`];
  for (const row of input.rows) {
    const label = row.label.padEnd(12, " ");
    lines.push(`${row.icon} ${label}${row.moons.join("")}`);
  }
  let foot = `${input.streak}-day streak`;
  if (input.showTime) foot += ` · ${formatClock(input.totalMs)}`;
  foot += input.hints === 0 ? " · no hints" : ` · ${input.hints} hint${input.hints === 1 ? "" : "s"}`;
  lines.push(foot);
  return lines.join("\n");
}

export function shareAlt(input: ShareInput): string {
  const bits = input.rows.map((row) => {
    const full = row.moons.filter((m) => m === "🌕").length;
    return `${row.label.trim()} ${full} of ${row.moons.length} untouched`;
  });
  const hints = input.hints === 0 ? "no hints" : `${input.hints} hints`;
  return `${input.product} ${input.number}: ${bits.join("; ")}; ${input.streak}-day streak, ${hints}.`;
}

/** Partial trio share exists only in dev, behind the flag. */
export function allowPartialTrioShare(dev: boolean, flag: boolean, solvedCount: number): boolean {
  if (solvedCount >= 3) return true;
  return dev && flag && solvedCount > 0;
}

const SPOILER = /#[0-9a-f]{3,}|rose|iris|marigold|seafoam|row\s+\d|column\s+\d|,\d/i;

export function shareIsSpoilerFree(text: string): boolean {
  const body = text.split("\n").slice(1).join("\n");
  return !SPOILER.test(body);
}
