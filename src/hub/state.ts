import type { AvenueId } from "./avenues";

export interface BlockSlot {
  daily: unknown | null;
  endless: unknown | null;
  endlessBestScore: number;
  endlessBestCombo: number;
  endlessBestLines: number;
  dailyBestScore: number;
  endlessStarts: number;
  dailyTierDay: string | null;
  dailyBestTier: number;
}

export function emptyBlockSlot(): BlockSlot {
  return {
    daily: null,
    endless: null,
    endlessBestScore: 0,
    endlessBestCombo: 0,
    endlessBestLines: 0,
    dailyBestScore: 0,
    endlessStarts: 0,
    dailyTierDay: null,
    dailyBestTier: 0,
  };
}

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
  /** Highest Story level cleared. Level 1 is open at the start. */
  storyCleared: number;
}

export interface StarpeaksSlot {
  best: number;
  journeyLevel: number;
  daily: unknown | null;
  journey: unknown | null;
  endless: unknown | null;
}

export interface AlmanacSlot {
  taught: boolean;
  daily: unknown | null;
  sprint: unknown | null;
  sprintDay: string | null;
  sprintsToday: number;
}

export interface HubState {
  cleared: Record<string, AvenueId[]>;
  credited: string[];
  handoffDismissedOn: string | null;
  /** Coins earned from daily clears on one local date. Achievements are outside this cap. */
  coinDay: { date: string; earned: number } | null;
  ember: EmberSlot;
  mirrorwick: MirrorwickSlot;
  starpeaks: StarpeaksSlot;
  almanac: AlmanacSlot;
  blockgame: BlockSlot;
  /** Closed daily boards kept after the Hub day rolls. They leave Home and stay in history. */
  history: { date: string; avenue: string; board: unknown }[];
  /** ISO weeks that earned the five-day keepsake stamp. No Coins. */
  weeklyStamps: string[];
  /** Today's daily, parked while an All-Access archive replay uses the daily slot. */
  archiveHold: { avenue: AvenueId; daily: unknown } | null;
  /** Active archive replay, if any. */
  archivePlay: { avenue: AvenueId; date: string } | null;
}

export function emptyHub(): HubState {
  return {
    cleared: {},
    credited: [],
    handoffDismissedOn: null,
    coinDay: null,
    ember: { best: 0, pureClears: 0, daily: null, endless: null },
    mirrorwick: { solved: 0, run: null, storyCleared: 0 },
    starpeaks: { best: 0, journeyLevel: 1, daily: null, journey: null, endless: null },
    almanac: { taught: false, daily: null, sprint: null, sprintDay: null, sprintsToday: 0 },
    blockgame: emptyBlockSlot(),
    history: [],
    weeklyStamps: [],
    archiveHold: null,
    archivePlay: null,
  };
}

const AVENUES = new Set<AvenueId>(["mirrorwick", "starpeaks", "ember", "almanac", "blockgame"]);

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
  const starpeaks = row.starpeaks && typeof row.starpeaks === "object" ? row.starpeaks : null;
  const almanac = row.almanac && typeof row.almanac === "object" ? row.almanac : null;
  const blockgame = row.blockgame && typeof row.blockgame === "object" ? row.blockgame : null;
  return {
    cleared,
    credited: Array.isArray(row.credited) ? row.credited.filter((id) => typeof id === "string") : [],
    handoffDismissedOn: typeof row.handoffDismissedOn === "string" ? row.handoffDismissedOn : null,
    coinDay: coinDayOf(row.coinDay),
    ember: {
      best: numberOr(ember?.best, 0),
      pureClears: numberOr(ember?.pureClears, 0),
      daily: ember?.daily ?? null,
      endless: ember?.endless ?? null,
    },
    mirrorwick: {
      solved: numberOr(mirrorwick?.solved, 0),
      run: mirrorwick?.run ?? null,
      storyCleared: Math.max(0, numberOr(mirrorwick?.storyCleared, 0)),
    },
    starpeaks: {
      best: numberOr(starpeaks?.best, 0),
      journeyLevel: Math.max(1, numberOr(starpeaks?.journeyLevel, 1)),
      daily: starpeaks?.daily ?? null,
      journey: starpeaks?.journey ?? null,
      endless: starpeaks?.endless ?? null,
    },
    almanac: {
      taught: almanac?.taught === true,
      daily: almanac?.daily ?? null,
      sprint: almanac?.sprint ?? null,
      sprintDay: typeof almanac?.sprintDay === "string" ? almanac.sprintDay : null,
      sprintsToday: Math.max(0, numberOr(almanac?.sprintsToday, 0)),
    },
    blockgame: {
      ...emptyBlockSlot(),
      ...(blockgame ?? {}),
      daily: blockgame?.daily ?? null,
      endless: blockgame?.endless ?? null,
    },
    history: Array.isArray(row.history) ? row.history.filter((item) => item && typeof item === "object") as HubState["history"] : [],
    weeklyStamps: Array.isArray(row.weeklyStamps) ? row.weeklyStamps.filter((id) => typeof id === "string") : [],
    archiveHold: holdOf(row.archiveHold),
    archivePlay: playOf(row.archivePlay),
  };
}

function holdOf(value: unknown): HubState["archiveHold"] {
  if (!value || typeof value !== "object") return null;
  const row = value as { avenue?: string; daily?: unknown };
  if (row.avenue !== "mirrorwick" && row.avenue !== "starpeaks" && row.avenue !== "ember" && row.avenue !== "almanac" && row.avenue !== "blockgame") return null;
  return { avenue: row.avenue, daily: row.daily ?? null };
}

function playOf(value: unknown): HubState["archivePlay"] {
  if (!value || typeof value !== "object") return null;
  const row = value as { avenue?: string; date?: string };
  if (row.avenue !== "mirrorwick" && row.avenue !== "starpeaks" && row.avenue !== "ember" && row.avenue !== "almanac" && row.avenue !== "blockgame") return null;
  if (typeof row.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(row.date)) return null;
  return { avenue: row.avenue, date: row.date };
}

function coinDayOf(value: unknown): HubState["coinDay"] {
  if (!value || typeof value !== "object") return null;
  const row = value as { date?: unknown; earned?: unknown };
  if (typeof row.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(row.date)) return null;
  return { date: row.date, earned: numberOr(row.earned, 0) };
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}
