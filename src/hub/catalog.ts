import raw from "./catalog.json";

export type CustomizationKind = "theme" | "card-back" | "tile-skin" | "vial-style";
export type CustomizationGate = "owned" | "members" | "pack" | "purchase";

export interface Customization {
  id: string;
  kind: CustomizationKind;
  gameId: string;
  nameKey: string;
  priceUsd: number | null;
  assetRef: string;
  default: boolean;
  gate: CustomizationGate;
  /** Cathedral Glass is included with annual All-Access even when tracked on its own. */
  annualIncluded: boolean;
}

export const CATALOG: readonly Customization[] = raw.items as Customization[];

const BY_ID = new Map(CATALOG.map((item) => [item.id, item]));

export function itemById(id: string): Customization | undefined {
  return BY_ID.get(id);
}

export function slotKey(item: Pick<Customization, "kind" | "gameId">): string {
  return item.kind === "theme" ? "theme" : `${item.gameId}:${item.kind}`;
}

export function itemsOf(kind: CustomizationKind, gameId?: string): Customization[] {
  return CATALOG.filter((item) => item.kind === kind && (gameId == null || item.gameId === gameId));
}

export function themes(): Customization[] {
  return itemsOf("theme", "hub");
}

export function defaultActive(): Record<string, string> {
  const active: Record<string, string> = {};
  for (const item of CATALOG) {
    if (item.default) active[slotKey(item)] = item.id;
  }
  return active;
}

export interface UnlockAccount {
  ownedCustomizations: readonly string[];
  isAllAccessMember: boolean;
  annual: boolean;
}

export interface UnlockOptions {
  /** Dev-only preview of locked themes. Never unlocks skins. */
  previewLocked?: boolean;
}

/**
 * True when the item is a default, is owned, or All-Access is on.
 * All-Access covers the whole catalog, including entries added later.
 * Cathedral Glass also unlocks when `annual` is set.
 */
export function isUnlockedEntry(account: UnlockAccount, entry: Customization, opts?: UnlockOptions): boolean {
  if (entry.default) return true;
  if (account.ownedCustomizations.includes(entry.id)) return true;
  if (account.isAllAccessMember) return true;
  if (entry.annualIncluded && account.annual) return true;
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
  if (entry.default || account.ownedCustomizations.includes(id)) return "yours";
  if (isUnlockedEntry(account, entry, opts)) return "included";
  if (entry.gate === "members") return "members";
  if (entry.gate === "pack") return "pack";
  return "locked";
}

export function activeId(active: Record<string, string>, gameId: string, kind: CustomizationKind): string {
  const key = kind === "theme" ? "theme" : `${gameId}:${kind}`;
  const chosen = active[key];
  if (chosen && itemById(chosen)) return chosen;
  const fallback = CATALOG.find((item) => item.default && item.kind === kind && (kind === "theme" || item.gameId === gameId));
  return fallback?.id ?? "";
}
