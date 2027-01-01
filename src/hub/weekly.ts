import { addDays, isoWeek, isoWeekDates } from "../core/time";
import type { HubState } from "./state";

/** Hub Light days in the ISO week that contains `today`. A lit day has at least one daily clear. */
export function litDaysThisWeek(cleared: HubState["cleared"], today: string): string[] {
  return isoWeekDates(today).filter((date) => date <= today && (cleared[date] ?? []).length > 0);
}

export function weeklyGoalMet(cleared: HubState["cleared"], today: string): boolean {
  return litDaysThisWeek(cleared, today).length >= 5;
}

/** Award the keepsake stamp once per ISO week. Never pays Coins. */
export function awardWeeklyStamp(hub: HubState, today: string): HubState {
  if (!weeklyGoalMet(hub.cleared, today)) return hub;
  const week = isoWeek(today);
  if (hub.weeklyStamps.includes(week)) return hub;
  return { ...hub, weeklyStamps: [...hub.weeklyStamps, week] };
}

export function weekStart(today: string): string {
  return isoWeekDates(today)[0] ?? addDays(today, 0);
}
