import { applyEvents, dailyCredit, earn, type AccountState, type GameEvent } from "./account";
import type { AvenueId } from "./avenues";
import { clearDaily, hubSnapshot } from "./light";
import type { HubState } from "./state";

export interface DailyBooks {
  hub: HubState;
  account: AccountState;
}

/** First daily clear of an avenue on a date lights the hub, pays credits once, and posts events. */
export function applyDailyClear(books: DailyBooks, date: string, avenue: AvenueId, at: string, covered: ReadonlySet<string>): DailyBooks {
  const result = clearDaily(books.hub.cleared, date, avenue);
  if (!result.first) return books;
  let account = books.account;
  let credited = books.hub.credited;
  const key = `${date}:${avenue}`;
  if (!credited.includes(key)) {
    credited = [...credited, key];
    account = earn(account, dailyCredit(), `daily:${avenue}`, at);
  }
  const hub: HubState = { ...books.hub, cleared: result.cleared, credited };
  const events: GameEvent[] = [];
  if (result.count === 1) events.push({ metric: "hub.light", amount: 1 });
  if (result.count === 2) events.push({ metric: "hub.fullLantern", amount: 1 });
  const snap = hubSnapshot({ today: date, cleared: hub.cleared, covered });
  events.push({ metric: "hub.lightStreak", amount: snap.light.current });
  return { hub, account: applyEvents(account, events) };
}
