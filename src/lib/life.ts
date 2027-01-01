import { addDays, addMonths, diffDays, formatTime, startOfWeek, timesOverlap, weekdayIndex, formatShort } from "./dates";
import { dayItems } from "./day";
import type { BeautyItem, LifeData, Routine } from "./types";

export function addBeautyInterval(iso: string, count: number, unit: BeautyItem["interval_unit"]): string {
  const safe = Math.max(1, Math.round(count) || 1);
  if (unit === "days") return addDays(iso, safe);
  if (unit === "weeks") return addDays(iso, safe * 7);
  return addMonths(iso, safe);
}

export function nextBeautyDate(item: BeautyItem): string | null {
  if (!item.last_done) return null;
  return addBeautyInterval(item.last_done, item.interval_count, item.interval_unit);
}

export function beautyOccurrences(item: BeautyItem, from: string, until: string): string[] {
  const dates: string[] = [];
  let cursor = nextBeautyDate(item);
  if (!cursor) return dates;
  let guard = 0;
  while (cursor < from && guard < 80) {
    cursor = addBeautyInterval(cursor, item.interval_count, item.interval_unit);
    guard += 1;
  }
  while (cursor <= until && guard < 120) {
    dates.push(cursor);
    cursor = addBeautyInterval(cursor, item.interval_count, item.interval_unit);
    guard += 1;
  }
  return dates;
}

export function beautyDueSoon(items: BeautyItem[], today: string, within = 14): { item: BeautyItem; next: string; days: number }[] {
  return items
    .map((item) => {
      const next = nextBeautyDate(item) ?? today;
      return { item, next, days: diffDays(today, next) };
    })
    .filter((row) => row.days <= within)
    .sort((a, b) => a.days - b.days);
}

export function routinePeriod(routine: Routine, today: string, weekStart: LifeData["settings"]["week_start"]): string | null {
  const weekday = weekdayIndex(today);
  if (routine.cadence === "daily") {
    if (routine.weekdays.length && !routine.weekdays.includes(weekday)) return null;
    return today;
  }
  if (routine.weekdays.length && !routine.weekdays.includes(weekday) && !routine.weekdays.some((day) => {
    const start = startOfWeek(today, weekStart);
    for (let i = 0; i < 7; i += 1) if (weekdayIndex(addDays(start, i)) === day) return true;
    return false;
  })) {
    return startOfWeek(today, weekStart);
  }
  return startOfWeek(today, weekStart);
}

export function routineDueOn(routine: Routine, day: string): boolean {
  const weekday = weekdayIndex(day);
  if (routine.cadence === "daily") return !routine.weekdays.length || routine.weekdays.includes(weekday);
  return routine.weekdays.includes(weekday);
}

export function careThisWeek(data: LifeData, today: string) {
  const start = startOfWeek(today, data.settings.week_start);
  const end = addDays(start, 6);
  return data.routines.filter((routine) => {
    if (routine.area !== "care") return false;
    for (let day = start; day <= end; day = addDays(day, 1)) {
      if (routineDueOn(routine, day)) return true;
    }
    return false;
  });
}

export interface HeadsUp {
  id: string;
  date: string;
  message: string;
}

function minutes(value: string | null): number | null {
  if (!value) return null;
  const [hour, minute] = value.split(":").map(Number);
  if (Number.isNaN(hour) || Number.isNaN(minute)) return null;
  return hour * 60 + minute;
}

export function headsUp(data: LifeData, today: string, days = 7): HeadsUp[] {
  const flags: HeadsUp[] = [];
  for (let i = 0; i < days; i += 1) {
    const date = addDays(today, i);
    const blocks = [
      ...data.calendar_events.filter((event) => event.date === date).map((event) => ({
        title: event.title,
        start: event.start,
        end: event.end,
        place: event.location,
      })),
      ...data.appointments.filter((item) => item.date === date).map((item) => ({
        title: item.title,
        start: item.start,
        end: item.end,
        place: item.place || item.address,
      })),
      ...data.tasks.filter((task) => task.date === date && task.start).map((task) => ({
        title: task.title,
        start: task.start,
        end: task.end,
        place: "",
      })),
    ].sort((a, b) => (a.start ?? "").localeCompare(b.start ?? ""));

    for (let a = 0; a < blocks.length; a += 1) {
      for (let b = a + 1; b < blocks.length; b += 1) {
        if (timesOverlap(blocks[a].start, blocks[a].end, blocks[b].start, blocks[b].end)) {
          flags.push({
            id: `${date}-overlap-${a}-${b}`,
            date,
            message: `${blocks[a].title} overlaps ${blocks[b].title} on ${formatShort(date)}.`,
          });
        }
      }
    }

    if (blocks.length >= 6) {
      flags.push({ id: `${date}-packed`, date, message: `${formatShort(date)} has ${blocks.length} timed plans. That day looks packed.` });
    }

    for (let index = 1; index < blocks.length; index += 1) {
      const prevEnd = minutes(blocks[index - 1].end) ?? minutes(blocks[index - 1].start);
      const nextStart = minutes(blocks[index].start);
      if (prevEnd == null || nextStart == null) continue;
      const gap = nextStart - prevEnd;
      const travel = Boolean(blocks[index - 1].place || blocks[index].place);
      if (travel && gap >= 0 && gap < 30) {
        flags.push({
          id: `${date}-travel-${index}`,
          date,
          message: gap === 0
            ? `${blocks[index - 1].title} runs right into ${blocks[index].title}. Leave a little room if you can.`
            : `Only ${gap} minutes between ${blocks[index - 1].title} and ${blocks[index].title}. That may be tight for travel.`,
        });
      } else if (!travel && gap >= 0 && gap < 15) {
        flags.push({
          id: `${date}-rest-${index}`,
          date,
          message: `Only ${gap} minutes between ${blocks[index - 1].title} and ${blocks[index].title}. There is little rest time.`,
        });
      }
    }
  }
  return flags.slice(0, 12);
}

export function mapsUrl(address: string): string {
  return `https://maps.apple.com/?q=${encodeURIComponent(address)}`;
}

export function coachContext(data: LifeData, today: string): string {
  const prefs = data.settings.prefs.coach;
  const lines: string[] = [`Today is ${today}.`];
  if (prefs.schedule) {
    const events = data.calendar_events.filter((event) => event.date >= today && event.date <= addDays(today, 7));
    const appointments = data.appointments.filter((item) => item.date >= today && item.date <= addDays(today, 14));
    const checked = new Set(dayItems(data, today).filter((item) => item.done).map((item) => item.id));
    lines.push(`Schedule: ${events.map((event) => `${event.date} ${formatTime(event.start)} ${event.title}${checked.has(event.id) ? " (done)" : ""}`).join("; ") || "none"}.`);
    lines.push(`Appointments: ${appointments.map((item) => `${item.date} ${item.title}`).join("; ") || "none"}.`);
  }
  if (prefs.tasks) {
    const open = data.tasks.filter((task) => !task.done).slice(0, 12);
    lines.push(`Open tasks: ${open.map((task) => task.title).join("; ") || "none"}.`);
  }
  if (prefs.goals) {
    lines.push(`Goals: ${data.goals.map((goal) => goal.title).join("; ") || "none"}.`);
  }
  if (prefs.money) {
    lines.push(`Accounts: ${data.accounts.map((account) => `${account.name} ${account.balance}`).join("; ") || "none"}.`);
    lines.push(`Bills: ${data.bills.map((bill) => `${bill.name} ${bill.amount} due ${bill.due_date}`).join("; ") || "none"}.`);
  }
  if (prefs.health) {
    const checkin = data.checkins.find((item) => item.date === today);
    lines.push(checkin ? `Today check-in mood ${checkin.mood}, sleep ${checkin.sleep_hours}.` : "No check-in today.");
  }
  if (prefs.email) {
    const mail = data.email_cache.filter((item) => item.important && !item.handled).slice(0, 5);
    lines.push(`Important mail: ${mail.map((item) => item.subject).join("; ") || "none"}.`);
  }
  return lines.join("\n");
}
