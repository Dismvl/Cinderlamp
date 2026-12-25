/** Placeholder prices. Nothing here charges a card. */
export const PRICING = {
  allAccessMonthly: 4.99,
  allAccessYearly: 39.99,
  trialDays: 7,
  foundingYear: 24.99,
  noAds: {
    mirrorwick: 3.99,
    starpeaks: 2.99,
    ember: 2.99,
    almanac: 2.99,
    blockgame: 2.99,
  },
  themeMin: 1.99,
  themeMax: 2.99,
  cathedral: 2.99,
} as const;

export function usd(amount: number): string {
  return `$${amount.toFixed(2)}`;
}
