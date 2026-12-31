import { nowIso, uid } from "./ids";
import { mealTypeForClock } from "./meals";
import { spendingAccountId } from "./money";
import type { LifeData, MealType } from "./types";

export const CAPTURE_KINDS = ["task", "appointment", "expense", "meal", "water", "note"] as const;
export type CaptureKind = (typeof CAPTURE_KINDS)[number];

export interface CaptureItem {
  kind: CaptureKind;
  title: string;
  date: string;
  time: string | null;
  amount: number | null;
  category?: string;
  meal?: MealType;
}

const MEALS: MealType[] = ["breakfast", "lunch", "dinner", "snack"];

/** Keeps only well-formed items from the model, so nothing unexpected reaches saved data. */
export function cleanCaptureItems(raw: unknown, today: string, categories: string[] = []): CaptureItem[] {
  if (!Array.isArray(raw)) return [];
  const items: CaptureItem[] = [];
  for (const entry of raw.slice(0, 20)) {
    if (!entry || typeof entry !== "object") continue;
    const row = entry as Record<string, unknown>;
    const kind = CAPTURE_KINDS.find((value) => value === row.kind);
    const title = typeof row.title === "string" ? row.title.trim().slice(0, 200) : "";
    if (!kind || !title) continue;
    const date = typeof row.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(row.date) && !Number.isNaN(Date.parse(row.date)) ? row.date : today;
    const time = typeof row.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(row.time) ? row.time : null;
    const value = typeof row.amount === "number" && Number.isFinite(row.amount) ? Math.abs(row.amount) : null;
    const amount = value && value <= 1_000_000 ? value : null;
    if ((kind === "expense" || kind === "water") && !amount) continue;
    const item: CaptureItem = { kind, title, date, time, amount };
    if (kind === "expense" && typeof row.category === "string" && categories.includes(row.category)) item.category = row.category;
    const meal = MEALS.find((value) => value === row.meal);
    if (kind === "meal" && meal) item.meal = meal;
    items.push(item);
  }
  return items;
}

/** Puts each entry where it belongs: Planner, Appointments, Money, Wellness or Brain Dump. */
export function applyCapture(draft: LifeData, items: CaptureItem[], clock: string) {
  const stamp = nowIso();
  for (const { kind, title, date, time, amount, category, meal } of items) {
    if (kind === "task") {
      draft.tasks.unshift({ id: uid(), title, notes: "", date, start: time, end: null, priority_rank: null, done: false, hub_tag: "personal", repeat_rule: "none", due_date: date, completed_at: null, updated_at: stamp });
    } else if (kind === "appointment") {
      draft.appointments.unshift({ id: uid(), title, kind: draft.settings.prefs.appointmentTypes[0] ?? "Personal", date, start: time, end: null, provider: "", place: "", address: "", phone: "", notes: "", reminder_min: 30, updated_at: stamp });
    } else if (kind === "expense") {
      if (!amount) continue;
      draft.transactions.unshift({ id: uid(), account_id: spendingAccountId(draft.accounts), date, description: title, amount: -amount, category: category ?? "Other", pending: false, source: "manual", import_hash: uid(), plaid_transaction_id: null, updated_at: stamp });
    } else if (kind === "meal") {
      draft.meals.unshift({ id: uid(), date, time: time ?? clock, type: meal ?? mealTypeForClock(time ?? clock), description: title, favorite_id: null, updated_at: stamp });
    } else if (kind === "water") {
      draft.water_logs.unshift({ id: uid(), date, time: time ?? clock, amount: Math.min(20, Math.max(1, Math.round(amount ?? 1))), updated_at: stamp });
    } else {
      draft.brain_dump.unshift({ id: uid(), body: title, done: false, created_at: stamp, updated_at: stamp });
    }
  }
}
