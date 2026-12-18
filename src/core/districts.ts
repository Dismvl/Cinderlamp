import { weekdayOf, type Weekday } from "./time";

export interface DistrictsOffer {
  /** Free players do not see a weekday card at all. */
  show: boolean;
  /** Weekday play is members-only. Weekend is free. */
  membersOnly: boolean;
  tier: "easy" | "medium" | "hard" | null;
  label: string;
}

const EASY: Weekday[] = ["mon", "tue", "wed"];

/**
 * Wingplots is a weekend bonus, not part of the trio streak.
 * Saturday medium, Sunday hard, free for everyone.
 * Monday–Wednesday easy and Thursday–Friday medium are members-only,
 * and the home card is omitted for free players (not a locked teaser).
 */
export function districtsOffer(date: string, plan: "free" | "member"): DistrictsOffer {
  const day = weekdayOf(date);
  if (day === "sat") return { show: true, membersOnly: false, tier: "medium", label: "Weekend bonus" };
  if (day === "sun") return { show: true, membersOnly: false, tier: "hard", label: "Weekend bonus" };
  if (plan !== "member") return { show: false, membersOnly: true, tier: null, label: "" };
  const tier = EASY.includes(day) ? "easy" : "medium";
  return { show: true, membersOnly: true, tier, label: "Members" };
}

export const NARROW_BOARD_COPY = "This board needs a wider screen";

/** Large boards are hidden below these widths. They are never the daily. */
export function largeBoardFits(kind: "lanterns8" | "candles8" | "candles9" | "candles10", boardPx: number): boolean {
  const need = { lanterns8: 404, candles8: 392, candles9: 436, candles10: 480 }[kind];
  return boardPx >= need;
}
