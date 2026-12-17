import { useEffect, useState } from "preact/hooks";
import { getDailySource } from "../core/daily";
import type { KeyValue, SaveV1, Settings } from "../core/persist";
import { emptySave, loadSave, writeSave } from "../core/persist";
import { puzzleDateFrom } from "../core/time";
import { applyTheme, themeAccess, type ThemeId } from "../core/themes";
import { closureNote, streakView, yesterdayOf, type StreakView } from "./view";

export type RouteName =
  | { name: "home" }
  | { name: "play"; puzzle: "panes" | "lanterns" | "candles" }
  | { name: "result"; puzzle: "panes" | "lanterns" | "candles" }
  | { name: "trio" }
  | { name: "settings" }
  | { name: "howto" }
  | { name: "stats" }
  | { name: "paywall"; reason: "members" | "pack" | "archive" | "hints" }
  | { name: "districts" };

export interface Snap {
  save: SaveV1;
  route: RouteName;
  toast: string | null;
  view: StreakView;
}

let storage: KeyValue = memoryStorage();
let save: SaveV1 = emptySave();
let route: RouteName = { name: "home" };
let toast: string | null = null;
let toastTimer = 0;
let clock: () => Date = () => new Date();
let booted = false;
const listeners = new Set<() => void>();

export function memoryStorage(): KeyValue {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

function emit(): void {
  for (const listener of listeners) listener();
}

function persist(): void {
  try {
    writeSave(storage, save);
  } catch {
    /* The board still plays if storage is full. */
  }
}

export function now(): Date {
  return clock();
}

export function setClock(fn: () => Date): void {
  clock = fn;
}

export function getSave(): SaveV1 {
  return save;
}

export function snapshot(): Snap {
  return { save, route, toast, view: streakView(save, now()) };
}

export function useSnap(): Snap {
  const [, setTick] = useState(0);
  useEffect(() => {
    const listener = () => setTick((n) => n + 1);
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, []);
  return snapshot();
}

function motionOn(): boolean {
  if (save.settings.reducedMotion === "on") return true;
  if (save.settings.reducedMotion === "off") return false;
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function applyCurrentTheme(): void {
  if (typeof document === "undefined") return;
  applyTheme(document.documentElement, save.settings.theme, {
    highContrast: save.settings.highContrast,
    symbol: save.settings.symbolMode,
    reducedMotion: motionOn(),
    marks: save.settings.colourMarks,
  });
}

/** Drop in-progress boards whose puzzle date has rolled past 03:00 local. No win, no loss. */
export function archiveStale(target: SaveV1, today: string): void {
  for (const [key, prog] of Object.entries(target.progress)) {
    const date = key.slice(0, 10);
    const type = key.slice(11) as "panes" | "lanterns" | "candles";
    if (date >= today || prog.status !== "in_progress") continue;
    prog.status = "abandoned";
    const day = target.results[date] ?? {};
    const existing = day[type];
    if (!existing || existing.status === "in_progress") {
      day[type] = {
        status: "abandoned",
        activeMs: prog.activeMs,
        mistakes: prog.mistakes.length,
        hints: prog.hints,
        reveals: prog.reveals,
        checks: prog.checks,
        liveCheck: "liveCheckUsed" in prog ? prog.liveCheckUsed : false,
        moons: [],
        seals: { solved: false, clean: false, swift: false },
      };
    }
    target.results[date] = day;
  }
}

export function boot(nextStorage?: KeyValue): void {
  if (booted && !nextStorage) return;
  booted = true;
  if (nextStorage) storage = nextStorage;
  else if (typeof localStorage !== "undefined") storage = localStorage;
  save = loadSave(storage);
  const today = puzzleDateFrom(now());
  archiveStale(save, today);
  const offset = now().getTimezoneOffset();
  const last = save.opens[save.opens.length - 1];
  if (!last || last.date !== today || last.offset !== offset) save.opens.push({ date: today, offset });
  const view = streakView(save, now());
  const note = closureNote(view.report.calendar, yesterdayOf(today), save.notedClose);
  save.notedClose = yesterdayOf(today);
  persist();
  applyCurrentTheme();
  route = save.howToSeen ? { name: "home" } : { name: "howto" };
  toast = note;
  emit();
  if (note && typeof window !== "undefined") {
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toast = null;
      emit();
    }, 3600);
  }
}

export function go(next: RouteName): void {
  route = next;
  emit();
}

export function showToast(text: string): void {
  toast = text;
  emit();
  if (typeof window === "undefined") return;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast = null;
    emit();
  }, 3200);
}

export function dismissToast(): void {
  toast = null;
  emit();
}

export function patchSettings(partial: Partial<Settings>): void {
  save.settings = { ...save.settings, ...partial };
  persist();
  applyCurrentTheme();
  emit();
}

export function chooseTheme(id: ThemeId): void {
  const access = themeAccess(id, {
    member: false,
    ownsPack: false,
    previewLocked: import.meta.env.DEV && save.settings.previewLockedThemes,
  });
  if (access !== "open") {
    route = { name: "paywall", reason: access === "pack" ? "pack" : "members" };
    emit();
    return;
  }
  patchSettings({ theme: id });
}

export function markHowToSeen(): void {
  save.howToSeen = true;
  persist();
  route = { name: "home" };
  emit();
}

export async function ensureDaily(date: string): Promise<void> {
  if (save.dailies[date]) return;
  const daily = await getDailySource().load(date);
  if (save.dailies[date]) return;
  save.dailies[date] = daily;
  persist();
  emit();
}

export function resetForTests(next: KeyValue): void {
  booted = false;
  storage = next;
  save = emptySave();
  route = { name: "home" };
  toast = null;
  clock = () => new Date();
}

