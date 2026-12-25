/** Launch Sunday for the parked trio. Puzzle #1 is this local calendar date. */
export const LAUNCH_EPOCH = "2026-12-06";

/** Hub v1 day one. A game uses this when its own spec does not name an epoch. */
export const HUB_V1_EPOCH = "2026-12-17";

export const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

const WEEKDAY_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTH_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function parseDate(date: string): { y: number; m: number; d: number } {
  const [y, m, d] = date.split("-").map(Number);
  return { y: y!, m: m!, d: d! };
}

export function formatISO(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Calendar-day difference, b - a. */
export function daysBetween(a: string, b: string): number {
  const aa = parseDate(a);
  const bb = parseDate(b);
  const ua = Date.UTC(aa.y, aa.m - 1, aa.d);
  const ub = Date.UTC(bb.y, bb.m - 1, bb.d);
  return Math.round((ub - ua) / 86400000);
}

export function addDays(date: string, days: number): string {
  const p = parseDate(date);
  const dt = new Date(Date.UTC(p.y, p.m - 1, p.d + days));
  return formatISO(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function weekdayOf(date: string): Weekday {
  const p = parseDate(date);
  return WEEKDAYS[new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay()]!;
}

export function puzzleNumber(date: string, epoch = LAUNCH_EPOCH): number {
  return daysBetween(epoch, date) + 1;
}

/**
 * Hub day D runs from 03:00 local on D to 02:59 local on D+1.
 * Subtract three hours on the local wall clock, not a fixed UTC offset.
 */
export function hubDay(now: Date): string {
  const shifted = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    now.getHours() - 3,
    now.getMinutes(),
    now.getSeconds(),
    now.getMilliseconds(),
  );
  return formatISO(shifted.getFullYear(), shifted.getMonth() + 1, shifted.getDate());
}

/** The puzzle day rolls at 03:00 local. */
export function puzzleDateFrom(now: Date): string {
  return hubDay(now);
}

/** Local wall-clock instant for a calendar date and time. */
export function localAt(date: string, hour: number, minute: number, second = 0): Date {
  const p = parseDate(date);
  return new Date(p.y, p.m - 1, p.d, hour, minute, second, 0);
}

/**
 * Credit for a daily opened on startHubDay.
 * Returns the Hub day to credit, or null when the finish is practice.
 * `zoneOffset` is the opening zone's getTimezoneOffset(), so travel cannot extend the grace.
 */
export function creditHubDay(opts: {
  startHubDay: string;
  startedAt: Date;
  finishedAt: Date;
  zoneOffset?: number;
}): string | null {
  const rollover = wallInZone(addDays(opts.startHubDay, 1), 3, 0, 0, opts.zoneOffset);
  const graceEnd = wallInZone(addDays(opts.startHubDay, 1), 3, 30, 0, opts.zoneOffset);
  const started = opts.startedAt.getTime();
  const finished = opts.finishedAt.getTime();
  if (started >= rollover) return hubDay(opts.startedAt);
  if (finished < rollover) return opts.startHubDay;
  if (finished <= graceEnd) return opts.startHubDay;
  return null;
}

/**
 * After the 03:00 close, a missed-day check waits while a daily of that Hub day is still open,
 * until the board finishes or 03:30, whichever comes first.
 */
export function heldMissDay(now: Date, openStartDays: readonly string[]): string | null {
  const today = hubDay(now);
  const yesterday = addDays(today, -1);
  if (!openStartDays.includes(yesterday)) return null;
  const graceEnd = localAt(today, 3, 30, 0);
  const rollover = localAt(today, 3, 0, 0);
  if (now.getTime() < rollover.getTime() || now.getTime() >= graceEnd.getTime()) return null;
  return yesterday;
}

/** Instant of a wall-clock time. When zoneOffset is set, that offset is used instead of the device zone. */
function wallInZone(date: string, hour: number, minute: number, second: number, zoneOffset?: number): number {
  if (zoneOffset == null) return localAt(date, hour, minute, second).getTime();
  const p = parseDate(date);
  return Date.UTC(p.y, p.m - 1, p.d, hour, minute, second) + zoneOffset * 60_000;
}

/** Monday-first ISO week containing `date`. */
export function isoWeekDates(date: string): string[] {
  const idx = (WEEKDAYS.indexOf(weekdayOf(date)) + 6) % 7;
  const start = addDays(date, -idx);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function formatLongDate(date: string): string {
  const p = parseDate(date);
  const wd = new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay();
  return `${WEEKDAY_LONG[wd]} ${p.d} ${MONTH_LONG[p.m - 1]}`;
}

export function formatShareDate(date: string): string {
  const p = parseDate(date);
  const wd = new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay();
  return `${WEEKDAY_SHORT[wd]} ${p.d} ${MONTH_SHORT[p.m - 1]}`;
}

/** Greeting follows the device clock. Before the 03:00 Hub rollover the night still reads as evening. */
export function greetingFor(hour: number): string {
  if (hour < 3 || hour >= 18) return "Good evening";
  if (hour < 12) return "Good morning";
  return "Good afternoon";
}

export type HubMood = "morning" | "afternoon" | "evening";

/** Mood follows the same local clock as the greeting. Evening runs from 18:00 until 03:00. */
export function moodFor(hour: number): HubMood {
  if (hour < 3 || hour >= 18) return "evening";
  if (hour < 12) return "morning";
  return "afternoon";
}

export function moodLine(mood: HubMood, lit: boolean, full: boolean): string {
  if (full) return "Every light is on. Rest well.";
  if (lit) return "Welcome back. One light is on.";
  if (mood === "morning") return "A quiet start. Today's set is ready when you are.";
  if (mood === "evening") return "The garden is settling. Today's set is still here.";
  return "Today's set is ready when you are.";
}

export function nextRollover(now: Date): Date {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 3, 0, 0, 0);
  if (now.getTime() >= next.getTime()) next.setDate(next.getDate() + 1);
  return next;
}

export function formatRemain(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${sec}s`;
}

/** ISO week id, Monday-based, e.g. 2026-W45. */
export function isoWeek(date: string): string {
  const p = parseDate(date);
  const dt = new Date(Date.UTC(p.y, p.m - 1, p.d));
  const day = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((dt.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export function monthId(date: string): string {
  return date.slice(0, 7);
}

/** Sunday-first week containing `date`. */
export function weekDates(date: string): string[] {
  const idx = WEEKDAYS.indexOf(weekdayOf(date));
  const start = addDays(date, -idx);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/**
 * Stand-in for HMAC-SHA256(server secret, type|date|version) until the remote daily source exists.
 * Stable across players. Fits in 31 bits so re-seeds stay inside Python's 32-bit seed path.
 */
export function localSeed(type: string, date: string, version = "gen-1"): number {
  const s = `${type}|${date}|${version}`;
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const n = (h >>> 0) % 2147483647;
  return n === 0 ? 1 : n;
}
