import tokens from "./feel-tokens.json";

export const FEEL = tokens;

export function emberRim(value: number): string | null {
  const tier = FEEL.games.ember2048.tiers.find((row) => row.value === value);
  if (!tier?.rim) return null;
  const hex = tier.rim.split(" ").pop();
  return hex && hex.startsWith("#") ? hex : null;
}

export function streakStage(days: number): { id: string; name: string } {
  let current = FEEL.streak.stages[0]!;
  for (const stage of FEEL.streak.stages) {
    if (days >= stage.fromDay) current = stage;
  }
  return { id: current.id, name: current.name };
}
