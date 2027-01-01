import { useEffect, useState } from "preact/hooks";
import type { PuzzleId } from "../core/daily";
import { getDailySource } from "../core/daily";
import type { AnyProgress, KeyValue, PuzzleResult, SaveBody, SaveV2, Settings } from "../core/persist";
import { emptySave, loadSave, progressKey, writeSave } from "../core/persist";
import { isUnlocked, itemById, themeIdOf } from "../hub/catalog";
import { selectCustomization } from "../hub/account";
import { candlesPar } from "../mechanics/candles";
import { lanternsPar } from "../mechanics/lanterns";
import { panesPar } from "../mechanics/panes";
import { hintAllowance, sealsFor } from "../core/seals";
import { addDays, puzzleDateFrom } from "../core/time";
import { applyTheme, type ThemeId } from "../core/themes";
import { freshProgress, moonRow } from "./progress";
import { closureNote, streakView, yesterdayOf, type StreakView } from "./view";

export type PaywallReason = "members" | "pack" | "archive" | "hints" | "all-access" | "no-ads" | "theme" | "skin" | "mirrorwick-iap";

export type RouteName =
  | { name: "home" }
  | { name: "play"; puzzle: "panes" | "lanterns" | "candles" }
  | { name: "result"; puzzle: "panes" | "lanterns" | "candles" }
  | { name: "trio" }
  | { name: "settings" }
  | { name: "howto" }
  | { name: "stats" }
  | { name: "paywall"; reason: PaywallReason }
  | { name: "districts" }
  | { name: "achievements" }
  | { name: "customize" }
  | { name: "ember"; mode: "daily" | "endless" }
  | { name: "ember-result"; mode: "daily" | "endless" }
  | { name: "starpeaks"; mode: "daily" | "journey" | "endless" }
  | { name: "almanac"; sprint?: boolean }
  | { name: "sprint" }
  | { name: "mirrorwick"; mode: "daily" | "practice" | "story"; level?: number }
  | { name: "blockgame"; mode: "daily" | "endless" }
  | { name: "coins" }
  | { name: "story" }
  | { name: "archive" };

export type SheetKind = null | "hint" | "confirm-live" | "more";

export interface Snap {
  save: SaveV2;
  route: RouteName;
  toast: string | null;
  sheet: SheetKind;
  view: StreakView;
}

let storage: KeyValue = memoryStorage();
let save: SaveV2 = emptySave();
let route: RouteName = { name: "home" };
let paywallReturn: RouteName = { name: "home" };
let sheet: SheetKind = null;
let helpReturn: RouteName | null = null;
let toast: string | null = null;
let timerPaused = false;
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

export function getSave(): SaveV2 {
  return save;
}

export function updateSave(mutator: (save: SaveV2) => void): void {
  mutator(save);
  persist();
  emit();
}

export function snapshot(): Snap {
  return { save, route, toast, sheet, view: streakView(save, now()) };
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

/** Old in-progress hub dailies leave Home when the Hub day rolls, and stay in history. */
export function archiveHubDailies(target: SaveV2, today: string): void {
  const slots: { avenue: string; run: { date?: string | null } | null; clear: () => void }[] = [
    { avenue: "ember", run: target.hub.ember.daily as { date?: string | null } | null, clear: () => { target.hub.ember.daily = null; } },
    { avenue: "starpeaks", run: target.hub.starpeaks.daily as { date?: string | null } | null, clear: () => { target.hub.starpeaks.daily = null; } },
    { avenue: "almanac", run: target.hub.almanac.daily as { date?: string | null } | null, clear: () => { target.hub.almanac.daily = null; } },
    { avenue: "mirrorwick", run: target.hub.mirrorwick.run as { date?: string | null; mode?: string } | null, clear: () => { target.hub.mirrorwick.run = null; } },
    { avenue: "blockgame", run: target.hub.blockgame.daily as { date?: string | null } | null, clear: () => { target.hub.blockgame.daily = null; } },
  ];
  for (const slot of slots) {
    const date = slot.run?.date;
    if (!date || date >= today) continue;
    const clock = new Date();
    const inGrace = date === addDays(today, -1) && (clock.getHours() < 3 || (clock.getHours() === 3 && clock.getMinutes() < 30));
    if (inGrace) continue;
    if (slot.avenue === "mirrorwick" && (slot.run as { mode?: string }).mode !== "daily") continue;
    target.hub.history = [...(target.hub.history ?? []), { date, avenue: slot.avenue, board: slot.run }];
    slot.clear();
  }
}

/** Drop in-progress boards whose puzzle date has rolled past 03:00 local. No win, no loss. */
export function archiveStale(target: SaveBody, today: string): void {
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
  archiveHubDailies(save, today);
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
  sheet = null;
  emit();
}

export function openPaywall(reason: PaywallReason): void {
  if (route.name !== "paywall") paywallReturn = route;
  route = { name: "paywall", reason };
  sheet = null;
  emit();
}

export function closePaywall(): void {
  const back = paywallReturn;
  paywallReturn = { name: "home" };
  route = back.name === "paywall" ? { name: "home" } : back;
  sheet = null;
  emit();
}

export function openHelp(): void {
  helpReturn = route;
  route = { name: "howto" };
  sheet = null;
  emit();
}

export function closeHelp(): void {
  const back = helpReturn;
  helpReturn = null;
  route = back && back.name !== "howto" ? back : { name: "home" };
  emit();
}

export function setSheet(next: SheetKind): void {
  sheet = next;
  timerPaused = next != null;
  emit();
}

export function timerHold(): boolean {
  return timerPaused || sheet != null;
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
  const preview = import.meta.env.DEV && save.settings.previewLockedThemes;
  if (!isUnlocked(save.account, id, { previewLocked: preview })) {
    const gate = itemById(id)?.gate;
    openPaywall(gate === "pack" ? "pack" : "members");
    return;
  }
  const selected = selectCustomization(save.account, id, { previewLocked: preview });
  if (selected.ok) save.account = selected.account;
  patchSettings({ theme: id });
}

export function chooseCustomization(id: string): void {
  const preview = import.meta.env.DEV && save.settings.previewLockedThemes;
  const entry = itemById(id);
  if (!entry) return;
  if (!isUnlocked(save.account, id, { previewLocked: preview && entry.kind === "theme" })) {
    openPaywall(entry.gate === "pack" ? "pack" : entry.kind === "theme" ? "members" : "skin");
    return;
  }
  const selected = selectCustomization(save.account, id, { previewLocked: preview && entry.kind === "theme" });
  if (!selected.ok) return;
  save.account = selected.account;
  const theme = entry.kind === "theme" ? themeIdOf(entry.id) : null;
  if (theme) patchSettings({ theme });
  else {
    persist();
    emit();
  }
}

export function markHowToSeen(): void {
  save.howToSeen = true;
  persist();
  closeHelp();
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
  paywallReturn = { name: "home" };
  sheet = null;
  helpReturn = null;
  toast = null;
  clock = () => new Date();
}

function todayKey(id: PuzzleId): string {
  return progressKey(puzzleDateFrom(now()), id);
}

export function openPuzzle(id: PuzzleId): void {
  route = { name: "play", puzzle: id };
  sheet = null;
  emit();
  const today = puzzleDateFrom(now());
  void ensureDaily(today)
    .then(() => {
      const key = progressKey(today, id);
      const daily = save.dailies[today];
      if (daily && !save.progress[key]) {
        save.progress[key] = freshProgress(id, daily, save.settings.panesLiveCheck);
        persist();
        if (id === "panes" && save.settings.panesLiveCheck) showToast("Live check is on. This board can't earn Clean.");
        else emit();
      }
    })
    .catch(() => showToast("The lamp didn't catch."));
}

export function commitProgress(id: PuzzleId, prog: AnyProgress, message?: string): void {
  const today = puzzleDateFrom(now());
  const key = progressKey(today, id);
  save.progress[key] = prog;
  if (prog.status === "solved" || prog.status === "revealed") {
    const daily = save.dailies[today];
    if (daily) {
      const par = id === "panes" ? panesPar(daily.tier) : id === "lanterns" ? lanternsPar(daily.tier) : candlesPar(daily.tier);
      const result: PuzzleResult = {
        status: prog.status,
        activeMs: prog.activeMs,
        mistakes: prog.mistakes.length,
        hints: prog.hints,
        reveals: prog.reveals,
        checks: prog.checks,
        liveCheck: "liveCheckUsed" in prog ? prog.liveCheckUsed : false,
        moons: moonRow(id, daily, prog),
        seals: sealsFor({
          solved: prog.status === "solved",
          revealed: prog.status === "revealed",
          hints: prog.hints,
          mistakes: prog.mistakes.length,
          reveals: prog.reveals,
          liveCheckUsed: "liveCheckUsed" in prog ? prog.liveCheckUsed : false,
          activeMs: prog.activeMs,
          parMs: par,
          kind: id,
        }),
      };
      save.results[today] = { ...save.results[today], [id]: result };
    }
    route = { name: "result", puzzle: id };
    sheet = null;
  }
  persist();
  if (message) showToast(message);
  else emit();
}

export function addActive(id: PuzzleId, ms: number): void {
  const prog = save.progress[todayKey(id)];
  if (!prog || prog.status !== "in_progress" || timerHold()) return;
  prog.activeMs += ms;
}

export function flushActive(): void {
  persist();
}

export function requestLiveCheck(on: boolean): void {
  if (!on) {
    patchSettings({ panesLiveCheck: false });
    return;
  }
  const prog = save.progress[todayKey("panes")];
  if (prog && prog.status === "in_progress" && "liveCheckUsed" in prog && !prog.liveCheckUsed) {
    setSheet("confirm-live");
    return;
  }
  patchSettings({ panesLiveCheck: true });
  if (prog && "liveCheckUsed" in prog && prog.status === "in_progress") {
    prog.liveCheckUsed = true;
    persist();
    showToast("Live check is on. This board can't earn Clean.");
  }
}

export function confirmLive(on: boolean): void {
  sheet = null;
  timerPaused = false;
  if (!on) {
    emit();
    return;
  }
  save.settings = { ...save.settings, panesLiveCheck: true };
  const prog = save.progress[todayKey("panes")];
  if (prog && "liveCheckUsed" in prog) prog.liveCheckUsed = true;
  persist();
  applyCurrentTheme();
  showToast("Live check is on. This board can't earn Clean.");
}

export function allowance(): number {
  return hintAllowance({ member: false, adsWatchedOnBoard: 0 });
}

export function wake(): void {
  const today = puzzleDateFrom(now());
  archiveStale(save, today);
  archiveHubDailies(save, today);
  if (route.name === "play" || route.name === "result") {
    const key = progressKey(today, route.puzzle);
    if (!save.dailies[today] && !save.progress[key]) {
      route = { name: "home" };
      showToast("That lamp has gone out.");
      return;
    }
  }
  persist();
  emit();
}

