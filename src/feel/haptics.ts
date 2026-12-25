/** navigator.vibrate behind the haptics setting. No-op when unsupported or off. */
export function haptic(enabled: boolean, pattern: number | number[]): void {
  if (!enabled) return;
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  navigator.vibrate(pattern);
}

export const HAPTIC = {
  select: 10,
  softLand: 16,
  light: 20,
  quietNudge: 12,
  success: [20, 80, 10],
} as const;

export function buzz(enabled: boolean, kind: keyof typeof HAPTIC): void {
  haptic(enabled, HAPTIC[kind] as number | number[]);
}
