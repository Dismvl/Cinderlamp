import { mergeAccount, type AccountState } from "../hub/account";
import { mergeHub, emptyHub, type HubState } from "../hub/state";
import type { ThemeId } from "./themes";
import type { Edit } from "./share";
import type { CandlesBoard } from "../mechanics/candles";
import type { LanternsBoard } from "../mechanics/lanterns";
import type { PanesBoard } from "../mechanics/panes";

export interface Settings {
  theme: ThemeId;
  panesLiveCheck: boolean;
  timerVisible: boolean;
  colourMarks: boolean;
  symbolMode: boolean;
  highContrast: boolean;
  reducedMotion: "system" | "on" | "off";
  autoCheck: boolean;
  sound: boolean;
  haptics: boolean;
  /** Dev only. Ignored in production builds. */
  previewLockedThemes: boolean;
  /** Dev only. Ignored unless import.meta.env.DEV. */
  allowPartialTrioShare: boolean;
  /** Shows catalog items that have not passed the colourblind gate. */
  debugWardrobe: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: "mistlit-garden",
  panesLiveCheck: false,
  timerVisible: false,
  colourMarks: true,
  symbolMode: false,
  highContrast: false,
  reducedMotion: "system",
  autoCheck: false,
  sound: false,
  haptics: true,
  previewLockedThemes: false,
  allowPartialTrioShare: false,
  debugWardrobe: false,
};

export interface Seals {
  solved: boolean;
  clean: boolean;
  swift: boolean;
}

export interface PuzzleResult {
  status: "in_progress" | "solved" | "revealed" | "abandoned";
  activeMs: number;
  mistakes: number;
  hints: number;
  reveals: number;
  checks: number;
  liveCheck: boolean;
  moons: string[];
  seals: Seals;
}

export interface DayResults {
  panes?: PuzzleResult;
  lanterns?: PuzzleResult;
  candles?: PuzzleResult;
  districts?: PuzzleResult;
}

export interface DailyTrio {
  date: string;
  number: number;
  tier: string;
  seed: { panes: number; lanterns: number; candles: number };
  panes: PanesBoard;
  lanterns: LanternsBoard;
  candles: CandlesBoard;
}

export interface BaseProgress {
  hints: number;
  reveals: number;
  mistakes: string[];
  checks: number;
  activeMs: number;
  edits: Edit[];
  solved: boolean;
  revealed: boolean;
  status: PuzzleResult["status"];
  hintText: string | null;
  highlight: string | null;
  past: string[];
  future: string[];
}

export interface PanesProgress extends BaseProgress {
  fills: (number | null)[][];
  locked: boolean[][];
  cracks: string[];
  liveCheckUsed: boolean;
  brush: number | null;
  focus: { r: number; c: number } | null;
}

export interface LanternsProgress extends BaseProgress {
  /** null empty, w wisp, x mark */
  cells: ("w" | "x" | null)[][];
  locked: ("w" | "empty" | null)[][];
  cracks: string[];
  mode: "place" | "mark";
}

export interface CandlesProgress extends BaseProgress {
  placed: Record<string, number | null>;
  locked: Record<string, boolean>;
  notes: Record<string, number[]>;
  cracks: string[];
}

export type AnyProgress = PanesProgress | LanternsProgress | CandlesProgress;

export interface SaveBody {
  settings: Settings;
  howToSeen: boolean;
  dailies: Record<string, DailyTrio>;
  progress: Record<string, AnyProgress>;
  results: Record<string, DayResults>;
  opens: { date: string; offset: number }[];
  notedClose: string | null;
}

/** Schema before the hub. loadSave migrates this to SaveV2. */
export interface SaveV1 extends SaveBody {
  version: 1;
}

export interface SaveV2 extends SaveBody {
  version: 3;
  account: AccountState;
  hub: HubState;
}

export type Save = SaveV2;

export const SAVE_KEY = "cinderlamp.v1";
export const SAVE_VERSION = 3;

export function emptySave(): SaveV2 {
  return {
    version: 3,
    settings: { ...DEFAULT_SETTINGS },
    howToSeen: false,
    dailies: {},
    progress: {},
    results: {},
    opens: [],
    notedClose: null,
    account: mergeAccount(undefined),
    hub: emptyHub(),
  };
}

export interface KeyValue {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function loadSave(storage: KeyValue): SaveV2 {
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return emptySave();
    const parsed = JSON.parse(raw) as {
      version?: number;
      settings?: Partial<Settings>;
      account?: unknown;
      hub?: unknown;
      howToSeen?: boolean;
      dailies?: SaveV2["dailies"];
      progress?: SaveV2["progress"];
      results?: SaveV2["results"];
      opens?: SaveV2["opens"];
      notedClose?: string | null;
    };
    if (parsed.version !== 1 && parsed.version !== 2 && parsed.version !== 3) return emptySave();
    const base = emptySave();
    return {
      ...base,
      ...parsed,
      version: SAVE_VERSION,
      settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
      account: mergeAccount(parsed.account, parsed.settings?.theme),
      hub: mergeHub(parsed.hub),
    };
  } catch {
    return emptySave();
  }
}

export function writeSave(storage: KeyValue, save: SaveV2): void {
  storage.setItem(SAVE_KEY, JSON.stringify(save));
}

export function progressKey(date: string, type: string): string {
  return `${date}:${type}`;
}
