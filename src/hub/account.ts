import achievementsRaw from "./achievements-v1.json";
import blockAddon from "./achievements-block-addon.json";
import { BLOCKGAME_ENABLED } from "../games/blockgame/flag";
import names from "../names.json";
import costsRaw from "./costs.json";
import { activeId, canonicalId, CATALOG, defaultActive, isUnlockedEntry, itemById, type Customization, type UnlockOptions } from "./catalog";

export type SpendKind = "life" | "retry" | "rewind" | "hint";
export type AchievementStatus = "locked" | "unlocked" | "claimed";
export type ProgressMode = "count" | "reach";

interface AchievementFileItem {
  id: string;
  scope: string;
  title: string;
  description: string;
  metric: string;
  target: number;
  reward_coins: number;
  tier: string;
  hidden: boolean;
}

export interface AchievementDef {
  id: string;
  gameId: string;
  scope: string;
  title: string;
  description: string;
  nameKey: string;
  metric: string;
  mode: ProgressMode;
  target: number;
  reward: number;
  tier: string;
  hidden: boolean;
}

export interface AchievementProgress {
  progress: number;
  status: AchievementStatus;
}

export interface LedgerEntry {
  at: string;
  delta: number;
  reason: string;
  balance: number;
}

export interface AccountState {
  coins: number;
  ledger: LedgerEntry[];
  achievements: Record<string, AchievementProgress>;
  ownedCustomizations: string[];
  isAllAccessMember: boolean;
  annual: boolean;
  perks: string[];
  active: Record<string, string>;
}

export interface GameEvent {
  metric: string;
  amount: number;
}

function modeOf(metric: string): ProgressMode {
  if (metric.includes("highest") || metric.includes("distinct") || metric.includes("max_combo")) return "reach";
  return "count";
}

const FILE = {
  achievements: [
    ...(achievementsRaw as { achievements: AchievementFileItem[] }).achievements,
    ...(blockAddon as { achievements: AchievementFileItem[] }).achievements,
  ],
};

export const ACHIEVEMENTS: readonly AchievementDef[] = FILE.achievements.map((item) => ({
  id: item.id,
  gameId: item.scope,
  scope: item.scope,
  title: item.title,
  description: item.description,
  nameKey: item.id,
  metric: item.metric,
  mode: modeOf(item.metric),
  target: item.target,
  reward: item.reward_coins,
  tier: item.tier,
  hidden: item.hidden,
})).map((item) => {
  if (item.id !== "hub_garden_tour") return item;
  if (!BLOCKGAME_ENABLED) {
    return {
      ...item,
      target: 4,
      description: "Complete a daily in each of the 4 Hub games.",
    };
  }
  return {
    ...item,
    target: 5,
    description: `Complete a daily in Mirrorwick, Starpeaks, Ember 2048, Almanac, and ${names.blockgame}.`,
  };
});

const ACH_BY_ID = new Map(ACHIEVEMENTS.map((item) => [item.id, item]));
const LEDGER_CAP = costsRaw.ledgerCap;
const GAMES = costsRaw.games as Record<string, Record<SpendKind, number>>;

export function achievementById(id: string): AchievementDef | undefined {
  return ACH_BY_ID.get(id);
}

export function dailyCoin(): number {
  return costsRaw.dailyClear;
}

export function dailyCoinCap(): number {
  return costsRaw.dailyCap;
}

/** Members are ad-free everywhere. A per-game No Ads owner is ad-free in that game. */
export function isAdFree(account: Pick<AccountState, "isAllAccessMember" | "perks">, gameId?: string): boolean {
  if (account.isAllAccessMember) return true;
  if (!gameId) return false;
  return account.perks.includes(`no-ads:${gameId}`);
}

export function costFor(gameId: string, kind: SpendKind): number | null {
  const row = GAMES[gameId] ?? (gameId === "ember2048" ? GAMES.ember : undefined);
  if (!row || typeof row[kind] !== "number" || row[kind] <= 0) return null;
  return row[kind];
}

export function emptyAccount(): AccountState {
  return {
    coins: 0,
    ledger: [],
    achievements: {},
    ownedCustomizations: [],
    isAllAccessMember: false,
    annual: false,
    perks: [],
    active: defaultActive(),
  };
}

export function mergeAccount(raw: unknown, themeId?: string): AccountState {
  const base = emptyAccount();
  if (!raw || typeof raw !== "object") {
    if (themeId) base.active.hub_theme = canonicalId(themeId);
    return base;
  }
  const row = raw as Partial<AccountState> & { credits?: number; active?: Record<string, string> };
  const active = { ...base.active };
  if (row.active && typeof row.active === "object") {
    for (const value of Object.values(row.active)) {
      if (typeof value !== "string") continue;
      const id = canonicalId(value);
      const item = itemById(id);
      if (!item) continue;
      active[item.slot] = id;
    }
  }
  if (themeId && !row.active) active.hub_theme = canonicalId(themeId);
  const achievements: AccountState["achievements"] = {};
  if (row.achievements && typeof row.achievements === "object") {
    for (const [id, value] of Object.entries(row.achievements)) {
      if (!value || typeof value !== "object") continue;
      const progress = Number((value as AchievementProgress).progress);
      const status = (value as AchievementProgress).status;
      if (!Number.isFinite(progress)) continue;
      if (status !== "locked" && status !== "unlocked" && status !== "claimed") continue;
      if (!achievementById(id)) continue;
      achievements[id] = { progress, status };
    }
  }
  const coins = finite(row.coins, finite(row.credits, 0));
  return {
    coins,
    ledger: Array.isArray(row.ledger) ? row.ledger.filter(isLedger).slice(0, LEDGER_CAP) : [],
    achievements,
    ownedCustomizations: Array.isArray(row.ownedCustomizations)
      ? row.ownedCustomizations.filter((id): id is string => typeof id === "string").map(canonicalId)
      : [],
    isAllAccessMember: row.isAllAccessMember === true,
    annual: row.annual === true,
    perks: Array.isArray(row.perks) ? row.perks.filter((id): id is string => typeof id === "string") : [],
    active,
  };
}

function finite(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function isLedger(value: unknown): value is LedgerEntry {
  if (!value || typeof value !== "object") return false;
  const row = value as LedgerEntry;
  return typeof row.at === "string" && typeof row.delta === "number" && typeof row.reason === "string" && typeof row.balance === "number";
}

function withLedger(account: AccountState, delta: number, reason: string, at: string): AccountState {
  const balance = account.coins + delta;
  const entry: LedgerEntry = { at, delta, reason, balance };
  return { ...account, coins: balance, ledger: [entry, ...account.ledger].slice(0, LEDGER_CAP) };
}

export function earn(account: AccountState, amount: number, reason: string, at: string): AccountState {
  if (!Number.isFinite(amount) || amount <= 0) return account;
  return withLedger(account, amount, reason, at);
}

export function spend(account: AccountState, amount: number, reason: string, at: string): { account: AccountState; ok: boolean } {
  if (!Number.isFinite(amount) || amount <= 0 || account.coins < amount) return { account, ok: false };
  return { account: withLedger(account, -amount, reason, at), ok: true };
}

export function spendFor(account: AccountState, kind: SpendKind, gameId: string, at: string): { account: AccountState; ok: boolean; cost: number } {
  const cost = costFor(gameId, kind);
  if (cost == null) return { account, ok: false, cost: 0 };
  const result = spend(account, cost, `${kind}:${gameId}`, at);
  return { ...result, cost };
}

export function applyEvent(account: AccountState, event: GameEvent, at = ""): AccountState {
  if (!event.metric || !Number.isFinite(event.amount)) return account;
  let next = account;
  for (const def of ACHIEVEMENTS) {
    if (def.metric !== event.metric) continue;
    const prev = next.achievements[def.id] ?? { progress: 0, status: "locked" as const };
    const progress = def.mode === "reach" ? Math.max(prev.progress, event.amount) : prev.progress + event.amount;
    if (progress === prev.progress && (prev.status === "claimed" || progress < def.target)) continue;
    if (prev.status !== "claimed" && progress >= def.target) {
      const paid = earn(next, def.reward, `achievement:${def.id}`, at);
      next = { ...paid, achievements: { ...paid.achievements, [def.id]: { progress, status: "claimed" } } };
      continue;
    }
    next = { ...next, achievements: { ...next.achievements, [def.id]: { progress, status: prev.status } } };
  }
  return next;
}

export function applyEvents(account: AccountState, events: GameEvent[], at = ""): AccountState {
  return events.reduce((current, event) => applyEvent(current, event, at), account);
}

export function claim(account: AccountState, id: string, at: string): { account: AccountState; ok: boolean } {
  const def = achievementById(id);
  const prev = account.achievements[id];
  if (!def || !prev || prev.status !== "unlocked") return { account, ok: false };
  const earned = earn(account, def.reward, `achievement:${id}`, at);
  return {
    ok: true,
    account: {
      ...earned,
      achievements: { ...earned.achievements, [id]: { progress: prev.progress, status: "claimed" } },
    },
  };
}

export function progressOf(account: AccountState, id: string): AchievementProgress {
  return account.achievements[id] ?? { progress: 0, status: "locked" };
}

export function visibleAchievements(account: AccountState): AchievementDef[] {
  return ACHIEVEMENTS.filter((def) => (BLOCKGAME_ENABLED || def.scope !== "blockgame") && (!def.hidden || progressOf(account, def.id).status !== "locked"));
}

export function selectCustomization(account: AccountState, id: string, opts?: UnlockOptions): { account: AccountState; ok: boolean } {
  const entry = itemById(id);
  if (!entry || !isUnlockedEntry(account, entry, opts)) return { account, ok: false };
  const owned = entry.default || account.ownedCustomizations.map(canonicalId).includes(entry.id);
  const remembered = owned ? entry.id : account.active[`${entry.slot}:owned`] || catalogDefault(entry.slot);
  return {
    ok: true,
    account: {
      ...account,
      active: { ...account.active, [entry.slot]: entry.id, [`${entry.slot}:owned`]: remembered },
    },
  };
}

function catalogDefault(slot: string): string {
  return CATALOG.find((item) => item.slot === slot && item.default)?.id ?? "";
}

export function grantCustomization(account: AccountState, id: string): AccountState {
  const entry = itemById(id);
  if (!entry || account.ownedCustomizations.map(canonicalId).includes(entry.id)) return account;
  return { ...account, ownedCustomizations: [...account.ownedCustomizations, entry.id] };
}

export function activeEntry(account: AccountState, gameId: string, kind: Customization["kind"]): Customization | undefined {
  const id = activeId(account.active, gameId, kind);
  return (id && itemById(id)) || undefined;
}
