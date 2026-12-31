import { ARRAY_TABLES, type ArrayTable } from "./tables";
import { emptyData } from "./empty";
import { normalizeLifeData } from "./normalize";
import type { LifeData } from "./types";

export const BACKUP_APP = "life-hq";
export const BACKUP_VERSION = 1;
export const BACKUP_MAX_BYTES = 8_000_000;
export const BACKUP_MAX_ROWS = 20_000;

export interface LifeBackup {
  app: typeof BACKUP_APP;
  version: typeof BACKUP_VERSION;
  exported_at: string;
  data: LifeData;
}

const PARENTS: Partial<Record<ArrayTable, { table: ArrayTable; key: string }>> = {
  milestones: { table: "goals", key: "goal_id" },
  savings_entries: { table: "savings_goals", key: "goal_id" },
  debt_payments: { table: "debts", key: "debt_id" },
  routine_items: { table: "routines", key: "routine_id" },
  routine_checks: { table: "routines", key: "routine_id" },
  vision_items: { table: "vision_boards", key: "board_id" },
};

export function buildBackup(data: LifeData, exportedAt = new Date().toISOString()): LifeBackup {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exported_at: exportedAt,
    data: stripUserIds(normalizeLifeData(data)),
  };
}

export function parseBackup(input: unknown): { ok: true; data: LifeData } | { ok: false; error: string } {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "That file is not a Life HQ backup." };
  }
  const record = input as Record<string, unknown>;
  const enveloped = record.app === BACKUP_APP || record.version != null || record.data != null;
  if (enveloped) {
    if (record.app !== BACKUP_APP) return { ok: false, error: "That file is not a Life HQ backup." };
    if (record.version !== BACKUP_VERSION) return { ok: false, error: "That backup version is not supported." };
    if (!record.data || typeof record.data !== "object" || Array.isArray(record.data)) {
      return { ok: false, error: "That backup is missing its data." };
    }
  }
  const raw = (enveloped ? record.data : record) as Record<string, unknown>;
  if (!raw.settings || typeof raw.settings !== "object" || Array.isArray(raw.settings)) {
    return { ok: false, error: "That backup is missing settings." };
  }
  let rows = 0;
  for (const table of ARRAY_TABLES) {
    const value = raw[table];
    if (value == null) continue;
    if (!Array.isArray(value)) return { ok: false, error: `The ${table} list is not valid.` };
    const ids = new Set<string>();
    for (const item of value) {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        return { ok: false, error: `A ${table} row is not valid.` };
      }
      const id = (item as { id?: unknown }).id;
      if (typeof id !== "string" || !id.trim()) return { ok: false, error: `A ${table} row is missing an id.` };
      if (ids.has(id)) return { ok: false, error: `The ${table} list repeats an id.` };
      ids.add(id);
      rows += 1;
    }
  }
  if (rows > BACKUP_MAX_ROWS) return { ok: false, error: "That backup is too large to restore." };

  const merged = { ...emptyData(), ...raw, settings: { ...emptyData().settings, ...(raw.settings as object) } } as LifeData;
  for (const table of ARRAY_TABLES) {
    if (!Array.isArray((merged as unknown as Record<string, unknown>)[table])) {
      (merged as unknown as Record<string, unknown>)[table] = [];
    }
  }
  const data = stripUserIds(normalizeLifeData(merged));
  for (const [table, parent] of Object.entries(PARENTS) as [ArrayTable, { table: ArrayTable; key: string }][]) {
    const parentIds = new Set(((data as unknown as Record<string, { id: string }[]>)[parent.table] ?? []).map((row) => row.id));
    for (const row of (data as unknown as Record<string, Record<string, unknown>[]>)[table] ?? []) {
      const parentId = row[parent.key];
      if (typeof parentId === "string" && parentId && !parentIds.has(parentId)) {
        return { ok: false, error: `A ${table} row points at a missing ${parent.table} record.` };
      }
    }
  }
  return { ok: true, data };
}

function stripUserIds(data: LifeData): LifeData {
  const next = JSON.parse(JSON.stringify(data)) as LifeData & { user_id?: unknown };
  delete next.user_id;
  const settings = next.settings as LifeData["settings"] & { user_id?: unknown };
  delete settings.user_id;
  for (const table of ARRAY_TABLES) {
    const rows = ((next as unknown as Record<string, Record<string, unknown>[]>)[table] ?? []).map((row) => {
      const copy = { ...row };
      delete copy.user_id;
      delete copy.data_url;
      return copy;
    });
    (next as unknown as Record<string, unknown>)[table] = rows;
  }
  return next;
}

function csvCell(value: unknown): string {
  const text = value == null ? "" : typeof value === "string" ? value : JSON.stringify(value);
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function csvTable(headers: string[], rows: unknown[][]): string {
  return [headers.join(","), ...rows.map((row) => row.map(csvCell).join(","))].join("\n") + "\n";
}

export function moneyCsv(data: LifeData): string {
  const rows: unknown[][] = [];
  for (const account of data.accounts) {
    rows.push(["account", account.id, account.name, account.type, account.balance, account.as_of, account.institution, "", ""]);
  }
  for (const tx of data.transactions) {
    rows.push(["transaction", tx.id, tx.description, tx.category, tx.amount, tx.date, tx.account_id ?? "", tx.pending ? "pending" : "posted", tx.source]);
  }
  for (const bill of data.bills) {
    rows.push(["bill", bill.id, bill.name, "", bill.amount, bill.due_date, bill.repeat, bill.autopay ? "autopay" : "", ""]);
  }
  for (const line of data.budgets) {
    rows.push(["budget", line.id, line.category, "", line.amount, line.period_start, line.period_end, "", ""]);
  }
  for (const item of data.subscriptions) {
    rows.push(["subscription", item.id, item.name, item.cycle, item.amount, item.last_charge ?? "", "", "", ""]);
  }
  for (const goal of data.savings_goals) {
    rows.push(["savings_goal", goal.id, goal.name, "", goal.saved, goal.target_date ?? "", String(goal.target), "", ""]);
  }
  for (const entry of data.savings_entries) {
    rows.push(["savings_entry", entry.id, entry.note, entry.goal_id, entry.amount, entry.date, "", "", ""]);
  }
  for (const debt of data.debts) {
    rows.push(["debt", debt.id, debt.creditor, "", debt.current_balance, String(debt.due_day), String(debt.starting_balance), debt.apr ?? "", String(debt.minimum_payment)]);
  }
  for (const payment of data.debt_payments) {
    rows.push(["debt_payment", payment.id, payment.debt_id, "", payment.amount, payment.date, "", "", ""]);
  }
  return csvTable(["record_type", "id", "name", "detail", "amount", "date", "extra", "flag", "note"], rows);
}

export function trackersCsv(data: LifeData): string {
  const rows: unknown[][] = [];
  for (const checkin of data.checkins) {
    rows.push(["checkin", checkin.id, checkin.date, checkin.mood, checkin.energy, checkin.sleep_hours, checkin.water, checkin.exercise_min, checkin.note]);
  }
  for (const log of data.water_logs) {
    rows.push(["water", log.id, log.date, log.amount, log.time, "", "", "", ""]);
  }
  for (const meal of data.meals) {
    rows.push(["meal", meal.id, meal.date, meal.type, meal.time, meal.description, "", "", ""]);
  }
  for (const habit of data.settings.prefs.habits ?? []) {
    rows.push(["habit", habit.id, habit.name, habit.goal, habit.period, habit.unit, habit.icon, "", ""]);
  }
  for (const log of data.settings.prefs.habitLogs ?? []) {
    rows.push(["habit_log", log.id, log.date, log.value, log.habit_id, "", "", "", ""]);
  }
  return csvTable(["record_type", "id", "date", "value", "detail", "extra", "more", "note", "text"], rows);
}
