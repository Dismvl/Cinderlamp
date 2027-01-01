import { addDays, HUB_V1_EPOCH } from "../core/time";
import { beginAlmanac } from "../games/almanac/session";
import { beginRun as beginFyrn } from "../games/blockgame/session";
import { beginRun as beginEmber } from "../games/ember/session";
import { beginMw } from "../games/mirrorwick/session";
import { beginStarpeaks } from "../games/starpeaks/session";
import type { SaveV2 } from "../core/persist";
import type { AvenueId } from "./avenues";

export interface ArchiveHold {
  avenue: AvenueId;
  daily: unknown;
}

export interface ArchivePlay {
  avenue: AvenueId;
  date: string;
}

/** Past Hub days a member may replay. Today stays the free daily. */
export function archiveDates(today: string, count = 14): string[] {
  const dates: string[] = [];
  for (let offset = 1; offset <= count; offset++) {
    const date = addDays(today, -offset);
    if (date < HUB_V1_EPOCH) break;
    dates.push(date);
  }
  return dates;
}

export function playDay(save: SaveV2, today: string, avenue: AvenueId): string {
  return save.hub.archivePlay?.avenue === avenue ? save.hub.archivePlay.date : today;
}

function dailyOf(save: SaveV2, avenue: AvenueId): unknown {
  if (avenue === "ember") return save.hub.ember.daily;
  if (avenue === "starpeaks") return save.hub.starpeaks.daily;
  if (avenue === "almanac") return save.hub.almanac.daily;
  if (avenue === "mirrorwick") return save.hub.mirrorwick.run;
  return save.hub.blockgame.daily;
}

function writeDaily(save: SaveV2, avenue: AvenueId, daily: unknown): void {
  if (avenue === "ember") save.hub.ember.daily = daily;
  else if (avenue === "starpeaks") save.hub.starpeaks.daily = daily;
  else if (avenue === "almanac") save.hub.almanac.daily = daily;
  else if (avenue === "mirrorwick") save.hub.mirrorwick.run = daily;
  else save.hub.blockgame.daily = daily;
}

function markPractice(save: SaveV2, avenue: AvenueId): void {
  const daily = dailyOf(save, avenue);
  if (!daily || typeof daily !== "object") return;
  writeDaily(save, avenue, { ...(daily as object), practice: true });
}

/** Put today's daily back after an archive replay. Safe to call when nothing is held. */
export function restoreArchiveHold(save: SaveV2): void {
  const hold = save.hub.archiveHold;
  if (!hold) {
    save.hub.archivePlay = null;
    return;
  }
  writeDaily(save, hold.avenue, hold.daily);
  save.hub.archiveHold = null;
  save.hub.archivePlay = null;
}

/** Start a past daily as practice. Streaks, Hub Light, and Coins stay unchanged. */
export function startArchiveReplay(save: SaveV2, avenue: AvenueId, date: string, today: string): boolean {
  if (!save.account.isAllAccessMember) return false;
  if (date >= today || date < HUB_V1_EPOCH) return false;
  restoreArchiveHold(save);
  const held = dailyOf(save, avenue);
  const books = { account: save.account, hub: save.hub };
  let next = books;
  if (avenue === "ember") next = beginEmber(books, "daily", date);
  else if (avenue === "starpeaks") next = beginStarpeaks(books, "daily", date);
  else if (avenue === "almanac") next = beginAlmanac(books, date);
  else if (avenue === "mirrorwick") next = beginMw(books, "daily", date);
  else next = beginFyrn(books, "daily", date);
  save.account = next.account;
  save.hub = next.hub;
  markPractice(save, avenue);
  save.hub.archiveHold = { avenue, daily: held };
  save.hub.archivePlay = { avenue, date };
  return true;
}
