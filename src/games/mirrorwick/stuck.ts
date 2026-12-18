export type StuckState = "A" | "B" | "C1" | "C2" | "D" | "E" | "F";
export type StuckPrimary = "vial" | "rewind" | "looking";

export interface StuckPlan {
  state: StuckState;
  primary: StuckPrimary;
  vialAffordable: boolean;
  rewindAffordable: boolean;
}

/**
 * States A–F from the Mirrorwick stuck sheet.
 * A spend is never the filled primary when the balance cannot cover it.
 */
export function planStuck(opts: {
  coins: number;
  vialCost: number;
  rewindCost: number;
  freeRewinds: number;
  added: boolean;
}): StuckPlan {
  const vialAffordable = !opts.added && opts.vialCost > 0 && opts.coins >= opts.vialCost;
  const rewindAffordable = opts.freeRewinds > 0 || (opts.rewindCost > 0 && opts.coins >= opts.rewindCost);
  if (opts.added && !rewindAffordable) return { state: "F", primary: "looking", vialAffordable: false, rewindAffordable };
  if (opts.added) return { state: "E", primary: "rewind", vialAffordable: false, rewindAffordable };
  if (opts.freeRewinds > 0 && !vialAffordable) return { state: "A", primary: "rewind", vialAffordable, rewindAffordable };
  if (opts.freeRewinds > 0 && vialAffordable) return { state: "B", primary: "vial", vialAffordable, rewindAffordable };
  if (!vialAffordable && rewindAffordable) return { state: "C1", primary: "rewind", vialAffordable, rewindAffordable };
  if (vialAffordable) return { state: "D", primary: "vial", vialAffordable, rewindAffordable };
  return { state: "C2", primary: "looking", vialAffordable, rewindAffordable };
}
