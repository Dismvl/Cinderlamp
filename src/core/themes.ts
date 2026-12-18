export type ThemeId = "mistlit-garden" | "lamplit-cabinet" | "dusk-almanac" | "cathedral-glass";

/** Game pieces sit on this well under every hub theme, including light ones. */
export const BOARD_WELL = "#12202A";

export interface ThemeDef {
  id: ThemeId;
  /** camelCase key in the token JSON. */
  tokenKey: "mistlitGarden" | "lamplitCabinet" | "duskAlmanac" | "cathedralGlass";
  name: string;
  kind: "dark" | "light";
  entitlement: "owned" | "members" | "pack";
  /** Dark tile rim required by the token notes. */
  rim: string;
  grout: string;
  glyphInk: string;
  tiles: { rose: string; iris: string; marigold: string; seafoam: string };
  radiusTile: number;
  fontDisplay: string;
  fontBody: string;
  bg: string;
  surface1: string;
  text: string;
  text2: string;
  primary: string;
  onPrimary: string;
  accent: string;
  hint: string;
  warning: string;
  errorGentle: string;
  border: string;
  borderSubtle: string;
}

export const THEMES: Record<ThemeId, ThemeDef> = {
  "mistlit-garden": {
    id: "mistlit-garden",
    tokenKey: "mistlitGarden",
    name: "Mistlit Garden",
    kind: "dark",
    entitlement: "owned",
    rim: "#0E1A22",
    grout: "#4F8A6E",
    glyphInk: "#17111F",
    tiles: { rose: "#D66975", iris: "#5C80D2", marigold: "#F9DC58", seafoam: "#94E2E1" },
    radiusTile: 12,
    fontDisplay: "'Fraunces Variable', Fraunces, Georgia, serif",
    fontBody: "'Figtree Variable', Figtree, system-ui, sans-serif",
    bg: "#12202A",
    surface1: "#1B2F3B",
    text: "#EEF4EF",
    text2: "#AFC4C4",
    primary: "#F3A97A",
    onPrimary: "#1C120D",
    accent: "#9BD3A5",
    hint: "#9AD7F0",
    warning: "#F2C879",
    errorGentle: "#F59A8E",
    border: "#7FA1AE",
    borderSubtle: "#34525F",
  },
  "lamplit-cabinet": {
    id: "lamplit-cabinet",
    tokenKey: "lamplitCabinet",
    name: "Lamplit Cabinet",
    kind: "dark",
    entitlement: "members",
    rim: "#1D1527",
    grout: "#1D1527",
    glyphInk: "#17111F",
    tiles: { rose: "#D66975", iris: "#5C80D2", marigold: "#F9DC58", seafoam: "#94E2E1" },
    radiusTile: 6,
    fontDisplay: "'Cormorant Garamond', Georgia, serif",
    fontBody: "'Nunito Sans', system-ui, sans-serif",
    bg: "#1B1526",
    surface1: "#261E34",
    text: "#F6EEE6",
    text2: "#C4B8CC",
    primary: "#E9B872",
    onPrimary: "#241A12",
    accent: "#B9A2F0",
    hint: "#8FC9EA",
    warning: "#F0C070",
    errorGentle: "#F08A9B",
    border: "#8A7BA3",
    borderSubtle: "#3F3452",
  },
  "dusk-almanac": {
    id: "dusk-almanac",
    tokenKey: "duskAlmanac",
    name: "Dusk Almanac",
    kind: "light",
    entitlement: "members",
    rim: "#2B1D35",
    grout: "#E2D6E6",
    glyphInk: "#17111F",
    tiles: { rose: "#D66975", iris: "#5C80D2", marigold: "#F9DC58", seafoam: "#94E2E1" },
    radiusTile: 4,
    fontDisplay: "Spectral, Georgia, serif",
    fontBody: "Jost, system-ui, sans-serif",
    bg: "#EEE6EF",
    surface1: "#FBF7FA",
    text: "#2B1D35",
    text2: "#5E4D6B",
    primary: "#5A3B78",
    onPrimary: "#FBF7FA",
    accent: "#B8863B",
    hint: "#3D62A8",
    warning: "#8F5E0C",
    errorGentle: "#A83A55",
    border: "#7C6A88",
    borderSubtle: "#CDBFD3",
  },
  "cathedral-glass": {
    id: "cathedral-glass",
    tokenKey: "cathedralGlass",
    name: "Cathedral Glass",
    kind: "dark",
    entitlement: "pack",
    rim: "#0C0C10",
    grout: "#63687A",
    glyphInk: "#17111F",
    tiles: { rose: "#D66975", iris: "#5C80D2", marigold: "#F9DC58", seafoam: "#94E2E1" },
    radiusTile: 4,
    fontDisplay: "'EB Garamond', Georgia, serif",
    fontBody: "'Source Sans 3', system-ui, sans-serif",
    bg: "#15131C",
    surface1: "#1E1C28",
    text: "#F4EFE6",
    text2: "#C4B8A8",
    primary: "#E8B86A",
    onPrimary: "#1C140C",
    accent: "#7EB8E8",
    hint: "#8BB8E8",
    warning: "#E8C070",
    errorGentle: "#E08A8A",
    border: "#8B8498",
    borderSubtle: "#3A3848",
  },
};

const TOKEN_TO_ID: Record<ThemeDef["tokenKey"], ThemeId> = {
  mistlitGarden: "mistlit-garden",
  lamplitCabinet: "lamplit-cabinet",
  duskAlmanac: "dusk-almanac",
  cathedralGlass: "cathedral-glass",
};

export function themeIdFromTokenKey(key: string): ThemeId | null {
  return TOKEN_TO_ID[key as ThemeDef["tokenKey"]] ?? null;
}

export function themeAccess(
  id: ThemeId,
  opts: { member: boolean; ownsPack: boolean; previewLocked: boolean },
): "open" | "members" | "pack" {
  const theme = THEMES[id];
  if (theme.entitlement === "owned") return "open";
  if (opts.previewLocked) return "open";
  if (theme.entitlement === "members") return opts.member ? "open" : "members";
  return opts.ownsPack ? "open" : "pack";
}

export function applyTheme(
  root: HTMLElement,
  id: ThemeId,
  modes: { highContrast: boolean; symbol: boolean; reducedMotion: boolean; marks: boolean },
): void {
  const theme = THEMES[id];
  root.dataset.theme = id;
  root.dataset.contrast = modes.highContrast ? "high" : "normal";
  root.dataset.symbol = modes.symbol ? "on" : "off";
  root.dataset.motion = modes.reducedMotion ? "reduced" : "full";
  root.dataset.marks = modes.marks ? "on" : "off";
  const vars: Record<string, string> = {
    "--panes-rim": theme.rim,
    "--panes-grout": theme.grout,
    "--panes-glyph-ink": theme.glyphInk,
    "--r-tile": `${theme.radiusTile}px`,
    "--c-bg": theme.bg,
    "--c-surface": theme.surface1,
    "--c-text": theme.text,
    "--c-text-2": theme.text2,
    "--c-primary": theme.primary,
    "--c-on-primary": theme.onPrimary,
    "--c-accent": theme.accent,
    "--c-hint": theme.hint,
    "--c-warning": theme.warning,
    "--c-error": theme.errorGentle,
    "--c-border": theme.border,
    "--c-border-subtle": theme.borderSubtle,
    "--c-rose": theme.tiles.rose,
    "--c-iris": theme.tiles.iris,
    "--c-marigold": theme.tiles.marigold,
    "--c-seafoam": theme.tiles.seafoam,
    "--font-display": theme.fontDisplay,
    "--font-body": theme.fontBody,
  };
  for (const [key, value] of Object.entries(vars)) root.style.setProperty(key, value);
  root.style.colorScheme = theme.kind;
}
