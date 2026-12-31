import ICAL from "ical.js";
import { addDays, nowTime, todayISO, TZ } from "./dates";

export interface ParsedEvent {
  uid: string;
  title: string;
  date: string;
  start: string | null;
  end: string | null;
  location: string;
}

export interface ParsedCalendar {
  name: string;
  events: ParsedEvent[];
}

interface Range {
  /** Where the person is, so a meeting set in another city shows at their own time. */
  zone?: string;
  from?: string;
  to?: string;
  /** How far to write out daily, weekly and monthly repeats. Birthdays and other yearly ones go all the way. */
  repeatTo?: string;
}

const MOST_EVENTS = 4000;
const MOST_TURNS = 20000;
const LONGEST_STAY = 60;

function local(time: ICAL.Time, zone: string): { date: string; time: string | null } {
  const plain = time.toString();
  if (time.isDate) return { date: plain.slice(0, 10), time: null };
  if (!time.zone || time.zone === ICAL.Timezone.localTimezone) return { date: plain.slice(0, 10), time: plain.slice(11, 16) };
  const at = time.toJSDate();
  return { date: todayISO(at, zone), time: nowTime(at, zone) };
}

/** Reads a calendar file or feed: repeats are written out, all-day trips cover each day, cancelled plans are left out. */
export function readCalendar(ics: string, { zone = TZ, from = "0000-01-01", to = addDays(todayISO(new Date(), zone), 365), repeatTo = to }: Range = {}): ParsedCalendar {
  let roots: ICAL.Component[];
  try {
    const parsed = ICAL.parse(ics.trim());
    roots = (Array.isArray(parsed[0]) ? parsed : [parsed]).map((item: unknown[]) => new ICAL.Component(item));
  } catch {
    throw new Error("That does not look like a calendar.");
  }
  if (!roots.length || roots.some((root) => root.name !== "vcalendar")) throw new Error("That does not look like a calendar.");
  const events: ParsedEvent[] = [];

  function add(item: ICAL.Event, startTime: ICAL.Time, endTime: ICAL.Time | null, key: string) {
    if (String(item.component.getFirstPropertyValue("status") ?? "").toUpperCase() === "CANCELLED") return;
    const start = local(startTime, zone);
    const end = endTime ? local(endTime, zone) : null;
    const base = { title: item.summary?.trim() || "Untitled event", location: item.location?.trim() || "" };
    if (start.time) {
      if (start.date < from || start.date > to) return;
      events.push({ ...base, uid: key, date: start.date, start: start.time, end: end?.time && end.date === start.date && end.time > start.time ? end.time : null });
      return;
    }
    // An all-day event ends on the morning after its last day.
    for (let day = 0; day < LONGEST_STAY; day += 1) {
      const date = addDays(start.date, day);
      if (day && (!end || date >= end.date)) break;
      if (date >= from && date <= to) events.push({ ...base, uid: day ? `${key}#${day}` : key, date, start: null, end: null });
    }
  }

  for (const root of roots) {
    const series = new Map<string, { main: ICAL.Component[]; changed: ICAL.Component[] }>();
    for (const part of root.getAllSubcomponents("vevent")) {
      const start = part.getFirstPropertyValue("dtstart") as ICAL.Time | null;
      if (!start) continue;
      const uid = String(part.getFirstPropertyValue("uid") ?? `${start.toString()}-${part.getFirstPropertyValue("summary") ?? "event"}`);
      const row = series.get(uid) ?? { main: [], changed: [] };
      (part.hasProperty("recurrence-id") ? row.changed : row.main).push(part);
      series.set(uid, row);
    }
    for (const [uid, { main, changed }] of series) {
      try {
        // Changed days with no series of their own still belong on the calendar.
        if (!main.length) {
          for (const part of changed) {
            const item = new ICAL.Event(part, { exceptions: [] });
            add(item, item.startDate, item.endDate, `${uid}@${item.recurrenceId.toString()}`);
          }
          continue;
        }
        const event = new ICAL.Event(main[main.length - 1], { exceptions: changed });
        if (!event.isRecurring()) {
          add(event, event.startDate, event.endDate, uid);
          continue;
        }
        const turns = event.iterator();
        const early = addDays(from < "1900" ? "1900-01-01" : from, -LONGEST_STAY);
        const yearly = event.getRecurrenceTypes().YEARLY;
        const last = yearly || repeatTo > to ? to : repeatTo;
        const late = addDays(last, LONGEST_STAY);
        for (let turn = 0; turn < MOST_TURNS; turn += 1) {
          const next = turns.next();
          if (!next || next.toString().slice(0, 10) > late) break;
          if (next.toString().slice(0, 10) < early) continue;
          const found = event.getOccurrenceDetails(next);
          if (local(found.startDate, zone).date > last) continue;
          add(found.item, found.startDate, found.endDate, `${uid}@${next.toString()}`);
        }
      } catch {
        // One odd entry should not keep the rest of the calendar out.
      }
    }
  }
  events.sort((a, b) => `${a.date}${a.start ?? ""}`.localeCompare(`${b.date}${b.start ?? ""}`));
  return { name: String(roots[0].getFirstPropertyValue("x-wr-calname") ?? "").trim().slice(0, 60), events: events.slice(0, MOST_EVENTS) };
}

export function parseIcs(ics: string, range?: Range): ParsedEvent[] {
  return readCalendar(ics, range).events;
}

export function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host === "0.0.0.0") return true;
  if (/^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) return true;
  return false;
}
