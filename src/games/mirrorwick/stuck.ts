export type StuckState = "A" | "B" | "C1" | "C2" | "D" | "E" | "F";
export type StuckPrimary = "pay" | "starter" | "none";

/** +1 vial, once per level. */
export const VIAL_COIN_COST = 300;
/** Buy 3 Step-Backs and rewind. There is no 50-Coin rewind. */
export const REWIND_PACK_COST = 150;
export const LIFE_REFILL_COST = 600;

export interface StuckInput {
  coins: number;
  tokens: number;
  lives: number;
  freeRewinds: number;
  added: boolean;
  /** First time the water goes still on this install. Shows the starter offer. */
  firstStuck: boolean;
  nextLife?: string;
}

export interface StuckPlan {
  state: StuckState;
  primary: StuckPrimary;
  vialAffordable: boolean;
  rewindAffordable: boolean;
  rewindTitle: string;
  rewindSub: string;
  rewindLead: boolean;
  restartSub: string;
  restartDisabled: boolean;
  showStarter: boolean;
  showRefill: boolean;
  /** Plain note, not a button. State E only. */
  vialNote: string | null;
  foot: string;
  /** Visible rewarded-ad stub. Null only when the spec has no ad on that state. */
  adLabel: string | null;
}

const CLOSE = "Close keeps the board as is. Nothing here counts down.";

/**
 * States A–F from mirrorwick-design/modal_states.py.
 * A spend that the balance cannot cover is never the filled primary.
 * C2 and F keep a free path through the stubbed ad row.
 */
export function planStuck(input: StuckInput): StuckPlan {
  const { coins, tokens, lives, freeRewinds, added, firstStuck } = input;
  const nextLife = input.nextLife ?? "24:10";
  let state: StuckState;
  if (lives <= 0) state = "F";
  else if (added) state = "E";
  else if (firstStuck) state = "D";
  else if (freeRewinds > 0) state = "A";
  else if (tokens > 0) state = "B";
  else if (coins >= REWIND_PACK_COST) state = "C1";
  else state = "C2";

  const vialAffordable = state !== "E" && coins >= VIAL_COIN_COST;
  const freeRewind = state === "A" || state === "D";
  const tokenRewind = (state === "B" || state === "E" || state === "F") && tokens > 0;
  const packRewind = state === "C1" && coins >= REWIND_PACK_COST;
  const adRewind = state === "C2";
  const rewindAffordable = freeRewind || tokenRewind || packRewind || adRewind;

  let rewindTitle = "Rewind to before the stuck pour";
  let rewindSub = `Uses 1 Step-Back token · you have ${tokens}`;
  if (state === "A") rewindSub = `Free · ${freeRewinds} of 2 left this level (3 on boss levels)`;
  if (state === "D") rewindSub = "Free · 2 of 2 left this level";
  if (state === "C1") {
    rewindTitle = "Rewind: Buy 3 & rewind · 150 coins";
    rewindSub = `No tokens · one tap buys 3 and rewinds · ${Math.max(0, coins - REWIND_PACK_COST)} left`;
  }
  if (state === "C2") {
    rewindTitle = "Rewind: Watch ad for a Step-Back";
    rewindSub = `No Step-Back tokens · you have ${coins} coins`;
  }

  const primary: StuckPrimary = state === "E" ? "none" : state === "D" ? "starter" : "pay";
  const restartDisabled = state === "F";
  return {
    state,
    primary,
    vialAffordable,
    rewindAffordable,
    rewindTitle,
    rewindSub,
    rewindLead: state === "E",
    restartSub: restartDisabled
      ? `Needs 1 life · you have 0 · next life in ${nextLife}`
      : `Uses 1 life · you have ${lives}`,
    restartDisabled,
    showStarter: state === "D",
    showRefill: state === "F",
    vialNote: state === "E" ? "Vial already added" : null,
    foot: state === "E"
      ? "A vial was already added this level (once per level)."
      : state === "F"
        ? "Rewind and +1 vial never cost a life."
        : state === "D"
          ? "Optional, never blocks play, no countdown."
          : CLOSE,
    adLabel: state === "E" ? null : "Watch a short ad",
  };
}
