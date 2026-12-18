/** Register the offline worker on the web. Capacitor ships its own container and must not get this worker. */
export function registerPwa(): void {
  if (!import.meta.env.PROD) return;
  if (typeof window === "undefined") return;
  if (window.Capacitor) return;
  void import("virtual:pwa-register").then(({ registerSW }) => {
    registerSW({ immediate: true });
  });
}
