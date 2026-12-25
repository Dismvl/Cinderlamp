import { addDays, creditHubDay, localAt } from "../core/time";

const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function weekdayName(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return WEEKDAY[new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay()] ?? date;
}

/** Result copy for a daily that finished in the 03:30 grace, or after it. */
export function graceResultLine(run: {
  practice?: boolean;
  credited?: boolean;
  startedAt?: string;
  startHubDay?: string;
  startOffset?: number;
}, finishedAt = new Date()): string | null {
  if (!run.startHubDay || !run.startedAt) {
    if (!run.practice) return null;
    return "This Hub day's lamps have reset, so this one is practice. Today's board is waiting.";
  }
  const day = weekdayName(run.startHubDay);
  if (run.practice) return `${day}'s lamps have reset, so this one is practice. Today's board is waiting.`;
  const credit = creditHubDay({
    startHubDay: run.startHubDay,
    startedAt: new Date(run.startedAt),
    finishedAt,
    zoneOffset: run.startOffset,
  });
  const rollover = localAt(addDays(run.startHubDay, 1), 3, 0, 0).getTime();
  if (run.credited && credit === run.startHubDay && finishedAt.getTime() >= rollover) {
    return `Counted for ${day} — you made it before the lamps reset.`;
  }
  return null;
}
