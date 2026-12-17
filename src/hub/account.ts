import achievementsRaw from "./achievements.json";
import costsRaw from "./costs.json";
import { defaultActive, isUnlockedEntry, itemById, slotKey, type Customization, type UnlockOptions } from "./catalog";

export type SpendKind = "life" | "retry" | "rewind" | "hint";
export type AchievementStatus = "locked" | "unlocked" | "claimed";
export type ProgressMode = "count" | "reach";

export interface AchievementDef {
  id: string;
  gameId: string;
  nameKey: string;
  metric: string;
  mode: ProgressMode;
  target: number;
  reward: number;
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
  credits: number;
  ledger: LedgerEntry[];
  achievements: Record<string, AchievementProgress>;
  ownedCustomizations: string[];
  isAllAccessMember: boolean;
  annual: boolean;
  active: Record<string, string>;
}

export interface GameEvent {
  metric: string;
  amount: number;
}

export const ACHIEVEMENTS: readonly AchievementDef[] = achievementsRaw.items as AchievementDef[];
const ACH_BY_ID = new Map(ACHIEVEMENTS.map((item) => [item.id, item]));
const LEDGER_CAP = costsRaw.ledgerCap;
const GAMES = costsRaw.games as Record<string, Record<SpendKind, number>>;

export function achievementById(id: string): AchievementDef | undefined {
  return ACH_BY_ID.get(id);
}

export function dailyCredit(): number {
  return costsRaw.dailyClear;
}

export function costFor(gameId: string, kind: SpendKind): number | null {
  const row = GAMES[gameId];
  if (!row || typeof row[kind] !== "number" || row[kind] <= 0) return null;
  return row[kind];
}

export function emptyAccount(): AccountState {
  return {
    credits: 0,
    ledger: [],
    achievements: {},
    ownedCustomizations: [],
    isAllAccessMember: false,
    annual: false,
    active: defaultActive(),
  };
}

export function mergeAccount(raw: unknown, themeId?: string): AccountState {
  const base = emptyAccount();
  if (!raw || typeof raw !== "object") {
    if (themeId) base.active.theme = themeId;
    return base;
  }
  const row = raw as Partial<AccountState>;
  const active = { ...base.active };
  if (row.active && typeof row.active === "object") {
    for (const [key, value] of Object.entries(row.active)) {
      if (typeof value === "string" && itemById(value)) active[key] = value;
    }
  }
  if (themeId && !row.active) active.theme = themeId;
  const achievements: AccountState["achievements"] = {};
  if (row.achievements && typeof row.achievements === "object") {
    for (const [id, value] of Object.entries(row.achievements)) {
      if (!value || typeof value !== "object") continue;
      const progress = Number((value as AchievementProgress).progress);
      const status = (value as AchievementProgress).status;
      if (!Number.isFinite(progress)) continue;
      if (status !== "locked" && status !== "unlocked" && status !== "claimed") continue;
      achievements[id] = { progress, status };
    }
  }
  return {
    credits: finite(row.credits, 0),
    ledger: Array.isArray(row.ledger) ? row.ledger.filter(isLedger).slice(0, LEDGER_CAP) : [],
    achievements,
    ownedCustomizations: Array.isArray(row.ownedCustomizations) ? row.ownedCustomizations.filter((id) => typeof id === "string") : [],
    isAllAccessMember: row.isAllAccessMember === true,
    annual: row.annual === true,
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
  const balance = account.credits + delta;
  const entry: LedgerEntry = { at, delta, reason, balance };
  return { ...account, credits: balance, ledger: [entry, ...account.ledger].slice(0, LEDGER_CAP) };
}

export function earn(account: AccountState, amount: number, reason: string, at: string): AccountState {
  if (!Number.isFinite(amount) || amount <= 0) return account;
  return withLedger(account, amount, reason, at);
}

export function spend(account: AccountState, amount: number, reason: string, at: string): { account: AccountState; ok: boolean } {
  if (!Number.isFinite(amount) || amount <= 0 || account.credits < amount) return { account, ok: false };
  return { account: withLedger(account, -amount, reason, at), ok: true };
}

export function spendFor(account: AccountState, kind: SpendKind, gameId: string, at: string): { account: AccountState; ok: boolean; cost: number } {
  const cost = costFor(gameId, kind);
  if (cost == null) return { account, ok: false, cost: 0 };
  const result = spend(account, cost, `${kind}:${gameId}`, at);
  return { ...result, cost };
}

export function applyEvent(account: AccountState, event: GameEvent): AccountState {
  if (!event.metric || !Number.isFinite(event.amount)) return account;
  let achievements = account.achievements;
  let changed = false;
  for (const def of ACHIEVEMENTS) {
    if (def.metric !== event.metric) continue;
    const prev = achievements[def.id] ?? { progress: 0, status: "locked" as const };
    if (prev.status === "claimed") continue;
    const progress = def.mode === "reach" ? Math.max(prev.progress, event.amount) : prev.progress + event.amount;
    const status: AchievementStatus = prev.status === "unlocked" || progress >= def.target ? "unlocked" : "locked";
    if (progress === prev.progress && status === prev.status) continue;
    if (!changed) achievements = { ...achievements };
    achievements[def.id] = { progress, status };
    changed = true;
  }
  return changed ? { ...account, achievements } : account;
}

export function applyEvents(account: AccountState, events: GameEvent[]): AccountState {
  return events.reduce(applyEvent, account);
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
  return ACHIEVEMENTS.filter((def) => !def.hidden || progressOf(account, def.id).status !== "locked");
}

export function selectCustomization(account: AccountState, id: string, opts?: UnlockOptions): { account: AccountState; ok: boolean } {
  const entry = itemById(id);
  if (!entry || !isUnlockedEntry(account, entry, opts)) return { account, ok: false };
  return { account: { ...account, active: { ...account.active, [slotKey(entry)]: id } }, ok: true };
}

export function grantCustomization(account: AccountState, id: string): AccountState {
  if (!itemById(id) || account.ownedCustomizations.includes(id)) return account;
  return { ...account, ownedCustomizations: [...account.ownedCustomizations, id] };
}

export function activeEntry(account: AccountState, gameId: string, kind: Customization["kind"]): Customization | undefined {
  const id = account.active[kind === "theme" ? "theme" : `${gameId}:${kind}`];
  return (id && itemById(id)) || undefined;
}
