import type { AvenueId } from "./avenues";

export interface EmberSlot {
  best: number;
  pureClears: number;
  /** Filled by the Ember module. The shell stores the runs opaquely. */
  daily: unknown | null;
  endless: unknown | null;
}

export interface MirrorwickSlot {
  solved: number;
  run: unknown | null;
}

export interface HubState {
  cleared: Record<string, AvenueId[]>;
  credited: string[];
  handoffDismissedOn: string | null;
  ember: EmberSlot;
  mirrorwick: MirrorwickSlot;
}

export function emptyHub(): HubState {
  return {
    cleared: {},
    credited: [],
    handoffDismissedOn: null,
    ember: { best: 0, pureClears: 0, daily: null, endless: null },
    mirrorwick: { solved: 0, run: null },
  };
}

const AVENUES = new Set<AvenueId>(["mirrorwick", "starpeaks", "ember", "almanac"]);

export function mergeHub(raw: unknown): HubState {
  const base = emptyHub();
  if (!raw || typeof raw !== "object") return base;
  const row = raw as Partial<HubState>;
  const cleared: HubState["cleared"] = {};
  if (row.cleared && typeof row.cleared === "object") {
    for (const [date, list] of Object.entries(row.cleared)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Array.isArray(list)) continue;
      const avenues = list.filter((id): id is AvenueId => AVENUES.has(id as AvenueId));
      if (avenues.length) cleared[date] = avenues;
    }
  }
  const ember = row.ember && typeof row.ember === "object" ? row.ember : null;
  const mirrorwick = row.mirrorwick && typeof row.mirrorwick === "object" ? row.mirrorwick : null;
  return {
    cleared,
    credited: Array.isArray(row.credited) ? row.credited.filter((id) => typeof id === "string") : [],
    handoffDismissedOn: typeof row.handoffDismissedOn === "string" ? row.handoffDismissedOn : null,
    ember: {
      best: numberOr(ember?.best, 0),
      pureClears: numberOr(ember?.pureClears, 0),
      daily: ember?.daily ?? null,
      endless: ember?.endless ?? null,
    },
    mirrorwick: {
      solved: numberOr(mirrorwick?.solved, 0),
      run: mirrorwick?.run ?? null,
    },
  };
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}
