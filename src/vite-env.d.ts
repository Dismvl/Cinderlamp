/// <reference types="vite/client" />

declare module "virtual:pwa-register" {
  export function registerSW(options?: { immediate?: boolean }): (reloadPage?: boolean) => void;
}

interface Window {
  Capacitor?: unknown;
}

declare module "*.txt?raw" {
  const source: string;
  export default source;
}

declare module "*.css?raw" {
  const source: string;
  export default source;
}
