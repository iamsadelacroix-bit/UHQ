import { nowIso, uid } from "./ids";
import { routineDueOn, routinePeriod } from "./life";
import type { LifeData, Routine, RoutineItem, RoutineTemplate } from "./types";

export type ResetSlot = "care" | "home";

/** What a new person starts from. Every part of it can be changed. */
export const RESETS: Record<ResetSlot, { label: string; title: string; steps: string[] }> = {
  care: { label: "For your body", title: "Sunday body reset", steps: ["Stretch", "Moisturize", "Lay out clothes"] },
  home: { label: "For your home", title: "Sunday house reset", steps: ["Clear the sink", "Plan the week", "Restock basics"] },
};

export type DaySlot = "morning" | "night";

/** What the morning and night routines start from. Every part of it can be changed. */
export const DAY_ROUTINES: Record<DaySlot, { title: string; steps: string[]; looksLike: RegExp }> = {
  morning: { title: "Morning routine", steps: ["Drink a glass of water", "Make the bed", "Wash up and get dressed", "Look over today’s plan"], looksLike: /\bmorning\b|\bwake/i },
  night: { title: "Night routine", steps: ["Tidy up for 10 minutes", "Lay out tomorrow’s clothes", "Wash up and brush teeth", "Look at tomorrow’s plan"], looksLike: /\bnight|\bevening\b|\bbed\s?time\b|\bwind.?down\b/i },
};

export interface RoutineDraft {
  id?: string;
  title: string;
  area: Routine["area"];
  cadence: Routine["cadence"];
  weekdays: number[];
  steps: { id?: string; title: string }[];
}

export function stepsOf(data: LifeData, routineId: string): RoutineItem[] {
  return data.routine_items.filter((item) => item.routine_id === routineId).sort((a, b) => a.sort - b.sort);
}

/** The period its ticks count for: today for a daily routine, this week for a weekly one. */
export function periodOf(data: LifeData, routine: Routine, today: string): string {
  return routinePeriod(routine, today, data.settings.week_start) ?? today;
}

export function progressOf(data: LifeData, routine: Routine, today: string) {
  const period = periodOf(data, routine, today);
  const ticked = new Set(data.routine_checks.filter((row) => row.routine_id === routine.id && row.period === period && row.done).map((row) => row.item_id));
  const steps = stepsOf(data, routine.id).map((item) => ({ id: item.id, title: item.title, done: ticked.has(item.id) }));
  const done = steps.filter((step) => step.done).length;
  return { steps, done, complete: steps.length > 0 && done === steps.length, due: routineDueOn(routine, today) };
}

/** Ticks or unticks a step. Returns true when that finished the routine. */
export function toggleStep(draft: LifeData, routineId: string, itemId: string, today: string): boolean {
  const routine = draft.routines.find((row) => row.id === routineId);
  if (!routine) return false;
  const period = periodOf(draft, routine, today);
  const existing = draft.routine_checks.find((row) => row.routine_id === routineId && row.item_id === itemId && row.period === period);
  if (existing) {
    existing.done = !existing.done;
    existing.updated_at = nowIso();
  } else {
    draft.routine_checks.push({ id: uid(), routine_id: routineId, item_id: itemId, period, done: true, updated_at: nowIso() });
  }
  return (existing ? existing.done : true) && progressOf(draft, routine, today).complete;
}

/** Adds or changes a routine. Steps that stay keep their ticks; removed steps take theirs with them. */
export function saveRoutine(draft: LifeData, input: RoutineDraft, slot?: ResetSlot): string {
  const stamp = nowIso();
  const id = input.id ?? uid();
  const row = { title: input.title.trim(), area: input.area, cadence: input.cadence, weekdays: [...input.weekdays].sort((a, b) => a - b), updated_at: stamp };
  const existing = draft.routines.find((item) => item.id === id);
  if (existing) Object.assign(existing, row);
  else draft.routines.push({ id, notes: "", ...row });

  const steps = input.steps.map((step) => ({ ...step, title: step.title.trim() })).filter((step) => step.title);
  const kept = new Set(steps.map((step) => step.id).filter(Boolean));
  const gone = new Set(draft.routine_items.filter((item) => item.routine_id === id && !kept.has(item.id)).map((item) => item.id));
  draft.routine_items = draft.routine_items.filter((item) => !gone.has(item.id));
  draft.routine_checks = draft.routine_checks.filter((check) => !gone.has(check.item_id));
  steps.forEach((step, sort) => {
    const item = step.id ? draft.routine_items.find((entry) => entry.id === step.id) : undefined;
    if (!item) draft.routine_items.push({ id: uid(), routine_id: id, title: step.title, sort, updated_at: stamp });
    else if (item.title !== step.title || item.sort !== sort) Object.assign(item, { title: step.title, sort, updated_at: stamp });
  });
  if (slot) {
    draft.settings.prefs.resets = { ...draft.settings.prefs.resets, [slot]: id };
  }
  return id;
}

export function removeRoutine(draft: LifeData, id: string) {
  draft.routines = draft.routines.filter((row) => row.id !== id);
  draft.routine_items = draft.routine_items.filter((row) => row.routine_id !== id);
  draft.routine_checks = draft.routine_checks.filter((row) => row.routine_id !== id);
}

/** The body and house resets: the ones the person chose, else the first routine that looks like one. Removed ones stay removed. */
export function resetSlots(data: LifeData): { slot: ResetSlot; routine: Routine | null; hidden: boolean }[] {
  const chosen = data.settings.prefs.resets ?? {};
  return (["care", "home"] as const).map((slot) => {
    const routine = data.routines.find((row) => row.id === chosen[slot])
      ?? data.routines.find((row) => row.area === slot && /reset/i.test(row.title) && !Object.values(chosen).includes(row.id))
      ?? null;
    return { slot, routine, hidden: !routine && chosen[slot] === "none" };
  });
}

/** The routine that starts or ends the day: the one the person set up here, else a daily one that is named like it. */
export function dayRoutine(data: LifeData, slot: DaySlot): Routine | null {
  return data.routines.find((row) => row.id === data.settings.prefs.dayRoutines?.[slot])
    ?? data.routines.find((row) => row.cadence === "daily" && DAY_ROUTINES[slot].looksLike.test(row.title))
    ?? null;
}

export function saveDayRoutine(draft: LifeData, slot: DaySlot, input: RoutineDraft) {
  const id = saveRoutine(draft, input);
  draft.settings.prefs.dayRoutines = { ...draft.settings.prefs.dayRoutines, [slot]: id };
}

export function dayRoutineDraft(slot: DaySlot): RoutineDraft {
  return { title: DAY_ROUTINES[slot].title, area: "care", cadence: "daily", weekdays: [], steps: DAY_ROUTINES[slot].steps.map((title) => ({ title })) };
}

/** Tidying, resets and anything else due today besides the morning and night routines. */
export function choresOn(data: LifeData, today: string): Routine[] {
  const own = new Set([dayRoutine(data, "morning")?.id, dayRoutine(data, "night")?.id]);
  return data.routines.filter((row) => !own.has(row.id) && routineDueOn(row, today));
}

export function hideReset(draft: LifeData, slot: ResetSlot) {
  draft.settings.prefs.resets = { ...draft.settings.prefs.resets, [slot]: "none" };
}

export function draftFrom(source: RoutineTemplate | { data: LifeData; routine: Routine }): RoutineDraft {
  if ("data" in source) {
    const { data, routine } = source;
    return { id: routine.id, title: routine.title, area: routine.area, cadence: routine.cadence, weekdays: routine.weekdays, steps: stepsOf(data, routine.id).map(({ id, title }) => ({ id, title })) };
  }
  return { title: source.title, area: source.area, cadence: source.cadence, weekdays: source.weekdays, steps: source.items.map((title) => ({ title })) };
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function whenLabel(routine: Pick<Routine, "cadence" | "weekdays">): string {
  if (!routine.weekdays.length || routine.weekdays.length === 7) return routine.cadence === "daily" ? "Every day" : "Once a week";
  if (routine.weekdays.length === 1) return `${DAYS[routine.weekdays[0]]}s`;
  return routine.weekdays.map((day) => DAYS[day].slice(0, 3)).join(", ");
}
