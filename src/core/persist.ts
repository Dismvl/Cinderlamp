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
  /** Dev only. Ignored in production builds. */
  previewLockedThemes: boolean;
  /** Dev only. Ignored unless import.meta.env.DEV. */
  allowPartialTrioShare: boolean;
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
  previewLockedThemes: false,
  allowPartialTrioShare: false,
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

export interface SaveV1 {
  version: 1;
  settings: Settings;
  howToSeen: boolean;
  dailies: Record<string, DailyTrio>;
  progress: Record<string, AnyProgress>;
  results: Record<string, DayResults>;
  opens: { date: string; offset: number }[];
  notedClose: string | null;
}

export const SAVE_KEY = "cinderlamp.v1";

export function emptySave(): SaveV1 {
  return {
    version: 1,
    settings: { ...DEFAULT_SETTINGS },
    howToSeen: false,
    dailies: {},
    progress: {},
    results: {},
    opens: [],
    notedClose: null,
  };
}

export interface KeyValue {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function loadSave(storage: KeyValue): SaveV1 {
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return emptySave();
    const parsed = JSON.parse(raw) as SaveV1;
    if (parsed.version !== 1) return emptySave();
    return {
      ...emptySave(),
      ...parsed,
      settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
    };
  } catch {
    return emptySave();
  }
}

export function writeSave(storage: KeyValue, save: SaveV1): void {
  storage.setItem(SAVE_KEY, JSON.stringify(save));
}

export function progressKey(date: string, type: string): string {
  return `${date}:${type}`;
}
