import { creditHubDay, hubDay, localAt } from "../core/time";

export interface OpenStamp {
  startedAt: string;
  startHubDay: string;
  startOffset: number;
}

/** Stamp the open. A board opened for a Hub day other than the live clock keeps that Hub day, so a stored date is not re-keyed by a later clock. */
export function stampOpen(startHubDay: string, now = new Date()): OpenStamp {
  const live = hubDay(now);
  const at = live === startHubDay ? now : localAt(startHubDay, 12, 0, 0);
  return {
    startedAt: at.toISOString(),
    startHubDay,
    startOffset: at.getTimezoneOffset(),
  };
}

/** Hub day to credit, or null when the finish is practice. Older saves without a stamp keep their stored date. */
export function creditFor(
  run: { date: string | null; startedAt?: string; startHubDay?: string; startOffset?: number },
  finishedAt: string,
): string | null {
  if (!run.date) return null;
  if (!run.startedAt || !run.startHubDay) return run.date;
  const finished = new Date(finishedAt);
  if (Number.isNaN(finished.getTime())) return run.date;
  return creditHubDay({
    startHubDay: run.startHubDay,
    startedAt: new Date(run.startedAt),
    finishedAt: finished,
    zoneOffset: run.startOffset,
  });
}
