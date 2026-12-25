import { heldMissDay } from "../core/time";
import type { HubState } from "./state";

function runDate(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  const row = value as { date?: unknown; startHubDay?: unknown; won?: unknown; over?: unknown; finished?: unknown; mode?: unknown };
  if (row.won === true || row.finished === true) return null;
  if (typeof row.startHubDay === "string") return row.startHubDay;
  if (typeof row.date === "string") return row.date;
  return null;
}

/** Hub days whose daily board is still open. */
export function openDailyDays(hub: HubState): string[] {
  const days = [
    runDate(hub.ember.daily),
    runDate(hub.starpeaks.daily),
    runDate(hub.almanac.daily),
    runDate(hub.mirrorwick.run),
    runDate(hub.blockgame.daily),
  ];
  return days.filter((day): day is string => Boolean(day));
}

export function heldDayFor(hub: HubState, now = new Date()): string | null {
  return heldMissDay(now, openDailyDays(hub));
}
