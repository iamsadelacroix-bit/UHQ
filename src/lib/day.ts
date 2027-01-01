import { addDays, timeToMinutes, todayISO } from "./dates";
import { nowIso } from "./ids";
import { toggleTask } from "./tasks";
import type { LifeData, PlanMark } from "./types";

export type DayKind = "event" | "task" | "appointment";

export interface DayItem {
  id: string;
  title: string;
  start: string | null;
  end: string | null;
  place: string;
  kind: DayKind;
  done: boolean;
  /** It did not happen. It stays on the day, but nothing is waiting on it. */
  missed: boolean;
}

export interface DaySchedule {
  earlier: DayItem[];
  now: DayItem[];
  later: DayItem[];
  anytime: DayItem[];
}

/** Something with no end time is treated as lasting an hour; one that ends "before" it starts runs past midnight. */
export function endMinutes(item: { start: string | null; end: string | null }): number {
  const start = timeToMinutes(item.start) ?? 0;
  const end = timeToMinutes(item.end);
  if (end == null) return start + 60;
  return end <= start ? end + 24 * 60 : end;
}

/** Long enough to look back over a season, short enough to keep saving quick. */
const KEEP_MARKS_DAYS = 120;

function markKey(data: LifeData, kind: DayKind, id: string): { key: string; date: string } | null {
  if (kind === "task") return null;
  const row = kind === "event" ? data.calendar_events.find((item) => item.id === id) : data.appointments.find((item) => item.id === id);
  if (!row) return null;
  return { key: kind === "event" ? eventKey(row) : `a:${id}`, date: row.date };
}

function eventKey(row: { id: string; external_id?: string | null }) {
  return `e:${row.external_id ?? row.id}`;
}

function setMark(draft: LifeData, kind: DayKind, id: string, next: (mark: PlanMark | undefined) => Pick<PlanMark, "missed"> | null) {
  const found = markKey(draft, kind, id);
  if (!found) return;
  const marks = draft.settings.prefs.planMarks ?? [];
  const before = marks.find((item) => item.key === found.key && item.date === found.date);
  const after = next(before);
  const oldest = addDays(todayISO(), -KEEP_MARKS_DAYS);
  draft.settings.prefs.planMarks = [
    ...marks.filter((item) => item.key !== found.key && item.date >= oldest),
    ...(after ? [{ ...found, ...after }] : []),
  ];
}

/** The one way anything on a day is checked off, so the tick shows on every screen. */
export function toggleItem(draft: LifeData, kind: DayKind, id: string, today: string) {
  if (kind === "task") toggleTask(draft, id, today);
  else setMark(draft, kind, id, (mark) => (mark && !mark.missed ? null : {}));
}

/** For a plan that fell through: it stops being open without pretending it was done. */
export function toggleMissed(draft: LifeData, kind: DayKind, id: string) {
  setMark(draft, kind, id, (mark) => (mark?.missed ? null : { missed: true }));
}

/** Carries an unfinished task to the next day, or to today when that is later. */
export function moveTask(draft: LifeData, id: string, today: string) {
  const task = draft.tasks.find((row) => row.id === id);
  if (!task) return;
  const next = addDays(task.date ?? task.due_date ?? today, 1);
  task.date = next < today ? today : next;
  task.due_date = task.date;
  task.updated_at = nowIso();
}

export function openItems(data: LifeData, date: string): DayItem[] {
  return dayItems(data, date).filter((item) => !item.done && !item.missed);
}

/** When the evening starts: the evening briefing takes over and the day can be closed out. */
export const EVENING = "17:00";

/**
 * The day that has to be closed out before this one opens in the Planner, if any. Today waits for yesterday;
 * tomorrow waits for today once it is evening. Every other day stays open, so planning ahead is never blocked.
 */
export function dayToClose(data: LifeData, day: string, today: string, clock: string): string | null {
  const yesterday = addDays(today, -1);
  if (day === today && openItems(data, yesterday).length) return yesterday;
  if (day === addDays(today, 1) && clock >= EVENING && openItems(data, today).length) return today;
  return null;
}

export function dayItems(data: LifeData, date: string): DayItem[] {
  const marks = new Map((data.settings.prefs.planMarks ?? []).filter((item) => item.date === date).map((item) => [item.key, item]));
  const state = (key: string) => {
    const mark = marks.get(key);
    return { done: Boolean(mark && !mark.missed), missed: Boolean(mark?.missed) };
  };
  const events: DayItem[] = data.calendar_events.filter((item) => item.date === date)
    .map((item) => ({ id: item.id, title: item.title, start: item.start, end: item.end, place: item.location || "On your calendar", kind: "event", ...state(eventKey(item)) }));
  const appointments: DayItem[] = data.appointments.filter((item) => item.date === date)
    .map((item) => ({ id: item.id, title: item.title, start: item.start, end: item.end, place: item.place || item.kind, kind: "appointment", ...state(`a:${item.id}`) }));
  const tasks: DayItem[] = data.tasks.filter((item) => (item.date ?? item.due_date) === date)
    .map((item) => ({ id: item.id, title: item.title, start: item.start, end: item.end, place: item.notes || "On your list", kind: "task", done: item.done, missed: false }));
  return [...events, ...appointments, ...tasks];
}

/** One whole day, split by where the clock is. */
export function daySchedule(data: LifeData, date: string, clock: string): DaySchedule {
  const minute = timeToMinutes(clock) ?? 0;
  const schedule: DaySchedule = { earlier: [], now: [], later: [], anytime: [] };
  for (const item of dayItems(data, date)) {
    const start = timeToMinutes(item.start);
    if (start == null) schedule.anytime.push(item);
    else if (start > minute) schedule.later.push(item);
    else if (minute < endMinutes(item) && !item.done && !item.missed) schedule.now.push(item);
    else schedule.earlier.push(item);
  }
  for (const list of [schedule.earlier, schedule.now, schedule.later]) list.sort((a, b) => (a.start ?? "").localeCompare(b.start ?? ""));
  schedule.anytime.sort((a, b) => Number(a.done) - Number(b.done));
  return schedule;
}

export function itemHref(kind: DayItem["kind"], id: string, date: string) {
  if (kind === "appointment") return `/appointments?item=${encodeURIComponent(id)}`;
  return `/planner?date=${encodeURIComponent(date)}&item=${encodeURIComponent(id)}`;
}
