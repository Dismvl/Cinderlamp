/** navigator.vibrate behind the haptics setting. No-op when unsupported or off. */
export function haptic(enabled: boolean, pattern: number | number[]): void {
  if (!enabled) return;
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  navigator.vibrate(pattern);
}
