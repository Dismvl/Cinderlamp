import raw from "./customization-catalog.json";
import type { ThemeId } from "../core/themes";

export type CustomizationKind = "theme" | "card-back" | "tile-skin" | "vial-style" | "book-skin" | "piece-style";
export type UnlockKind = "free" | "purchase" | "all_access_or_purchase" | "no_ads_mirrorwick";
export type CustomizationGate = "owned" | "members" | "pack" | "purchase";

interface SlotDef {
  slot: string;
  name: string;
  applies_to: string[];
  default_item: string;
}

interface ItemDef {
  id: string;
  slot: string;
  name: string;
  description: string;
  unlock: UnlockKind;
  price_usd: number | null;
  is_default: boolean;
  cvd_safe_verified: boolean;
  affects_gameplay: boolean;
  release_version: string;
  sort_order: number;
  also_granted_by?: string[];
}

const SLOT_META: Record<string, { kind: CustomizationKind; gameId: string }> = {
  hub_theme: { kind: "theme", gameId: "hub" },
  starpeaks_card_back: { kind: "card-back", gameId: "starpeaks" },
  ember2048_tile_skin: { kind: "tile-skin", gameId: "ember" },
  mirrorwick_vial_style: { kind: "vial-style", gameId: "mirrorwick" },
  almanac_book_skin: { kind: "book-skin", gameId: "almanac" },
  block_piece_style: { kind: "piece-style", gameId: "blockgame" },
};

const THEME_IDS: Record<string, ThemeId> = {
  "hub_theme.mistlit_garden": "mistlit-garden",
  "hub_theme.lamplit_cabinet": "lamplit-cabinet",
  "hub_theme.dusk_almanac": "dusk-almanac",
  "hub_theme.cathedral_glass": "cathedral-glass",
};

const LEGACY_IDS: Record<string, string> = {
  "mistlit-garden": "hub_theme.mistlit_garden",
  "lamplit-cabinet": "hub_theme.lamplit_cabinet",
  "dusk-almanac": "hub_theme.dusk_almanac",
  "cathedral-glass": "hub_theme.cathedral_glass",
  "ember-glow": "ember2048_tile_skin.ember_default",
  "ember-hearth": "ember2048_tile_skin.terracotta_hearth",
  "mw-classic": "mirrorwick_vial_style.mirrorwick_default",
  "mw-ink": "mirrorwick_vial_style.moonlit_filigree",
  "sp-night": "starpeaks_card_back.starlit_default",
  "sp-gilded": "starpeaks_card_back.silver_crescent",
};

export interface Customization {
  id: string;
  slot: string;
  kind: CustomizationKind;
  gameId: string;
  name: string;
  description: string;
  unlock: UnlockKind;
  priceUsd: number | null;
  default: boolean;
  cvdSafe: boolean;
  gate: CustomizationGate;
  /** Kept so older annual saves still type-check. The v1 catalog does not grant Cathedral Glass by annual alone. */
  annualIncluded: boolean;
  sort: number;
}

const file = raw as { slots: SlotDef[]; items: ItemDef[] };

function gateFor(unlock: UnlockKind): CustomizationGate {
  if (unlock === "free") return "owned";
  if (unlock === "all_access_or_purchase") return "members";
  if (unlock === "purchase") return "pack";
  return "purchase";
}

function adapt(item: ItemDef): Customization {
  const meta = SLOT_META[item.slot] ?? { kind: "theme" as const, gameId: "hub" };
  return {
    id: item.id,
    slot: item.slot,
    kind: meta.kind,
    gameId: meta.gameId,
    name: item.name,
    description: item.description,
    unlock: item.unlock,
    priceUsd: item.price_usd,
    default: item.is_default,
    cvdSafe: item.cvd_safe_verified,
    gate: gateFor(item.unlock),
    annualIncluded: false,
    sort: item.sort_order,
  };
}

export const CATALOG: readonly Customization[] = file.items.map(adapt).sort((a, b) => a.sort - b.sort);
export const SLOTS: readonly SlotDef[] = file.slots;

const BY_ID = new Map(CATALOG.map((item) => [item.id, item]));

export function canonicalId(id: string): string {
  return LEGACY_IDS[id] ?? id;
}

export function itemById(id: string): Customization | undefined {
  return BY_ID.get(canonicalId(id));
}

export function themeIdOf(id: string): ThemeId | null {
  return THEME_IDS[canonicalId(id)] ?? null;
}

export function catalogIdForTheme(theme: ThemeId): string {
  return Object.entries(THEME_IDS).find(([, value]) => value === theme)?.[0] ?? "hub_theme.mistlit_garden";
}

export function slotKey(item: Pick<Customization, "slot" | "kind" | "gameId">): string {
  if (item.slot) return item.slot;
  return item.kind === "theme" ? "hub_theme" : `${item.gameId}:${item.kind}`;
}

export function itemsOf(kind: CustomizationKind, gameId?: string): Customization[] {
  return CATALOG.filter((item) => item.kind === kind && (gameId == null || item.gameId === gameId));
}

export function themes(): Customization[] {
  return itemsOf("theme", "hub");
}

/** Release builds show defaults and items Prism has signed off. */
export function shipsInRelease(item: Customization): boolean {
  return item.default || item.cvdSafe;
}

export function visibleItems(kind: CustomizationKind, gameId: string | undefined, debug: boolean): Customization[] {
  return itemsOf(kind, gameId).filter((item) => debug || shipsInRelease(item));
}

/** A quiet line replaces unsigned extras. The default itself still shows. */
export function slotNeedsQuietLine(kind: CustomizationKind, gameId: string | undefined): boolean {
  return !itemsOf(kind, gameId).some((item) => !item.default && item.cvdSafe);
}

export const QUIET_SLOT = "More styles are on the way";

export function defaultActive(): Record<string, string> {
  const active: Record<string, string> = {};
  for (const item of CATALOG) {
    if (item.default) active[item.slot] = item.id;
  }
  return active;
}

export interface UnlockAccount {
  ownedCustomizations: readonly string[];
  isAllAccessMember: boolean;
  annual: boolean;
  perks?: readonly string[];
}

export interface UnlockOptions {
  previewLocked?: boolean;
}

/**
 * A default is owned. A purchase in `ownedCustomizations` is owned.
 * Active All-Access equips the whole catalog, including entries added later.
 * Quiet House also opens with the Mirrorwick No Ads perk.
 */
export function isUnlockedEntry(account: UnlockAccount, entry: Customization, opts?: UnlockOptions): boolean {
  if (entry.default || entry.unlock === "free") return true;
  if (account.ownedCustomizations.map(canonicalId).includes(entry.id)) return true;
  if (account.isAllAccessMember) return true;
  if (entry.unlock === "no_ads_mirrorwick" && account.perks?.includes("no-ads:mirrorwick")) return true;
  if (opts?.previewLocked && entry.kind === "theme") return true;
  return false;
}

export function isUnlocked(account: UnlockAccount, id: string, opts?: UnlockOptions): boolean {
  const entry = itemById(id);
  if (!entry) return false;
  return isUnlockedEntry(account, entry, opts);
}

export type AccessLabel = "yours" | "included" | "members" | "pack" | "locked";

export function accessLabel(account: UnlockAccount, id: string, opts?: UnlockOptions): AccessLabel {
  const entry = itemById(id);
  if (!entry) return "locked";
  if (entry.default || account.ownedCustomizations.map(canonicalId).includes(entry.id)) return "yours";
  if (isUnlockedEntry(account, entry, opts)) return "included";
  if (entry.unlock === "all_access_or_purchase") return "members";
  if (entry.unlock === "purchase") return "pack";
  return "locked";
}

export function activeId(active: Record<string, string>, gameId: string, kind: CustomizationKind): string {
  const slot = CATALOG.find((item) => item.kind === kind && item.gameId === gameId)?.slot;
  const chosen = slot ? active[slot] : undefined;
  if (chosen && itemById(chosen)) return canonicalId(chosen);
  const fallback = CATALOG.find((item) => item.default && item.kind === kind && item.gameId === gameId);
  return fallback?.id ?? "";
}
