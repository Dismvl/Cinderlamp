import { applyEvents, dailyCoin, dailyCoinCap, earn, type AccountState, type GameEvent } from "./account";
import type { AvenueId } from "./avenues";
import { BLOCKGAME_ENABLED } from "../games/blockgame/flag";
import { clearDaily } from "./light";
import type { HubState } from "./state";
import { awardWeeklyStamp } from "./weekly";

export interface DailyBooks {
  hub: HubState;
  account: AccountState;
}

const AVENUE_METRIC: Record<AvenueId, string> = {
  mirrorwick: "mirrorwick.daily_reflections_cleared_total",
  starpeaks: "starpeaks.daily_constellations_cleared_total",
  ember: "ember2048.daily_targets_reached_total",
  almanac: "almanac.daily_completed_total",
  blockgame: "blockgame.daily_targets_reached_total",
};

/** First daily clear of an avenue on a date lights the hub and pays Coins, capped per day. */
export function applyDailyClear(books: DailyBooks, date: string, avenue: AvenueId, at: string, _covered: ReadonlySet<string>): DailyBooks {
  const result = clearDaily(books.hub.cleared, date, avenue);
  if (!result.first) return books;
  const already = books.hub.coinDay?.date === date ? books.hub.coinDay.earned : 0;
  const pay = Math.min(dailyCoin(), Math.max(0, dailyCoinCap() - already));
  let account = pay > 0 ? earn(books.account, pay, `daily:${avenue}`, at) : books.account;
  const seen = new Set<string>();
  for (const list of Object.values(result.cleared)) {
    for (const id of list) {
      if (id === "blockgame" && !BLOCKGAME_ENABLED) continue;
      seen.add(id);
    }
  }
  const events: GameEvent[] = [
    { metric: "hub.daily_activities_completed_total", amount: 1 },
    { metric: AVENUE_METRIC[avenue], amount: 1 },
    { metric: "hub.distinct_avenues_with_daily_completed", amount: seen.size },
  ];
  if (result.count === 1) events.push({ metric: "hub.hub_light_days_total", amount: 1 });
  if (result.count === 2) events.push({ metric: "hub.full_lantern_days_total", amount: 1 });
  account = applyEvents(account, events, at);
  const hub: HubState = awardWeeklyStamp({
    ...books.hub,
    cleared: result.cleared,
    coinDay: { date, earned: already + pay },
  }, date);
  return { hub, account };
}
