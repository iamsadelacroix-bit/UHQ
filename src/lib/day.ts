import { timeToMinutes } from "./dates";
import type { LifeData } from "./types";

export interface DayItem {
  id: string;
  title: string;
  start: string | null;
  end: string | null;
  place: string;
  kind: "event" | "task" | "appointment";
  done: boolean;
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

export function dayItems(data: LifeData, date: string): DayItem[] {
  const events: DayItem[] = data.calendar_events.filter((item) => item.date === date)
    .map((item) => ({ id: item.id, title: item.title, start: item.start, end: item.end, place: item.location || "On your calendar", kind: "event", done: false }));
  const appointments: DayItem[] = data.appointments.filter((item) => item.date === date)
    .map((item) => ({ id: item.id, title: item.title, start: item.start, end: item.end, place: item.place || item.kind, kind: "appointment", done: false }));
  const tasks: DayItem[] = data.tasks.filter((item) => (item.date ?? item.due_date) === date)
    .map((item) => ({ id: item.id, title: item.title, start: item.start, end: item.end, place: item.notes || "On your list", kind: "task", done: item.done }));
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
    else if (minute < endMinutes(item) && !item.done) schedule.now.push(item);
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
