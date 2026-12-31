import { emptyData } from "./empty";
import { mergePrefs } from "./prefs";
import type { LifeData } from "./types";

const ARRAYS = [
  "appointments",
  "routines",
  "routine_items",
  "routine_checks",
  "beauty_items",
  "vision_boards",
  "vision_items",
  "brain_dump",
  "coach_messages",
  "design_themes",
  "stickers",
  "assistant_notes",
] as const;

function asNumber(value: unknown, fallback = 0): number {
  const next = typeof value === "number" ? value : Number(value);
  return Number.isFinite(next) ? next : fallback;
}

function asNumberOrNull(value: unknown): number | null {
  if (value == null || value === "") return null;
  const next = Number(value);
  return Number.isFinite(next) ? next : null;
}

function coerceRows<T extends object>(rows: T[] | undefined, keys: string[], nullable: string[] = []): T[] {
  return (rows ?? []).map((row) => {
    const next = { ...row } as Record<string, unknown>;
    for (const key of keys) next[key] = asNumber(next[key]);
    for (const key of nullable) next[key] = asNumberOrNull(next[key]);
    return next as T;
  });
}

export function normalizeLifeData(input: LifeData): LifeData {
  const data = { ...emptyData(), ...input };
  data.settings = { ...emptyData().settings, ...input.settings, prefs: mergePrefs(input.settings?.prefs) };
  data.settings.setup_step = asNumber(data.settings.setup_step);
  data.settings.water_goal = asNumber(data.settings.water_goal, 8);
  data.settings.buffer = asNumber(data.settings.buffer, 50);
  data.settings.payday_weekday = asNumberOrNull(data.settings.payday_weekday);
  data.settings.expected_pay = asNumberOrNull(data.settings.expected_pay);
  data.settings.planned_savings = asNumber(data.settings.planned_savings);
  data.alert_rules = {
    ...data.alert_rules,
    checking_floor: asNumber(data.alert_rules?.checking_floor, 50),
    purchase_over: asNumber(data.alert_rules?.purchase_over, 100),
    bill_days: asNumber(data.alert_rules?.bill_days, 3),
  };
  for (const key of ARRAYS) {
    if (!Array.isArray(data[key])) (data as unknown as Record<string, unknown>)[key] = [];
  }
  data.tasks = coerceRows(data.tasks, [], ["priority_rank"]);
  data.goals = coerceRows(data.goals, ["progress_value", "target_value"]);
  data.accounts = coerceRows(data.accounts, ["balance"]);
  data.transactions = coerceRows(data.transactions, ["amount"]);
  data.imports = coerceRows(data.imports, ["rows_added", "rows_skipped"]);
  data.budgets = coerceRows(data.budgets, ["amount"]);
  data.bills = coerceRows(data.bills, ["amount"]);
  data.subscriptions = coerceRows(data.subscriptions, ["amount"]);
  data.savings_goals = coerceRows(data.savings_goals, ["target", "saved"]);
  data.savings_entries = coerceRows(data.savings_entries, ["amount"]);
  data.debts = coerceRows(data.debts, ["starting_balance", "current_balance", "minimum_payment", "due_day"], ["apr"]);
  data.debt_payments = coerceRows(data.debt_payments, ["amount"]);
  data.checkins = (data.checkins ?? []).map((item) => ({
    ...item,
    extras: item.extras ?? {},
    mood: asNumber(item.mood),
    energy: asNumber(item.energy),
    sleep_hours: asNumber(item.sleep_hours),
    water: asNumber(item.water),
    exercise_min: asNumber(item.exercise_min),
  }));
  data.water_logs = coerceRows(data.water_logs, ["amount"]);
  data.beauty_items = coerceRows(data.beauty_items, ["interval_count"], ["cost"]);
  data.vision_boards = coerceRows(data.vision_boards, ["year"]);
  data.documents = coerceRows(data.documents, ["size"]);
  data.stickers = coerceRows(data.stickers, ["x", "y", "size", "rotation"]);
  data.appointments = coerceRows(data.appointments, [], ["reminder_min"]);
  data.settings.prefs.trackerGoals = {
    sleep: asNumber(data.settings.prefs.trackerGoals?.sleep, 8),
    exercise: asNumber(data.settings.prefs.trackerGoals?.exercise, 20),
    water: asNumber(data.settings.prefs.trackerGoals?.water, 8),
  };
  data.settings.prefs.habits = (data.settings.prefs.habits ?? []).map((habit) => ({ ...habit, goal: asNumber(habit.goal, 1) }));
  data.settings.prefs.habitLogs = (data.settings.prefs.habitLogs ?? []).map((log) => ({ ...log, value: asNumber(log.value) }));
  for (const layout of Object.values(data.settings.prefs.pages ?? {})) {
    for (const section of layout.sections ?? []) {
      if (!section.tracker) continue;
      section.tracker.value = asNumber(section.tracker.value);
      section.tracker.goal = asNumber(section.tracker.goal, 1);
    }
  }
  return data;
}
