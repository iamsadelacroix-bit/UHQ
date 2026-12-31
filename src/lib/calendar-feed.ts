import { addDays } from "./dates";
import { nowIso, uid } from "./ids";
import type { ParsedEvent } from "./ics";
import type { CalendarLink, LifeData } from "./types";

/** How far each way a linked calendar is kept. */
export function feedRange(today: string) {
  return { from: addDays(today, -31), to: addDays(today, 3653), repeatTo: addDays(today, 731) };
}

/** iPhone links start with webcal, which is the same address over https. "" when it is not a link. */
export function cleanLink(raw: string): string {
  const link = raw.trim().replace(/^webcals?:\/\//i, "https://");
  try {
    return new URL(link).protocol === "https:" ? link : "";
  } catch {
    return "";
  }
}

const feed = (data: LifeData) => data.connections.find((item) => item.provider === "ical");

export function calendarLinks(data: LifeData): CalendarLink[] {
  if (data.settings.prefs.calendars) return data.settings.prefs.calendars;
  const old = cleanLink(data.settings.ical_url);
  return old && feed(data)?.status === "connected" ? [{ url: old, name: "My calendar" }] : [];
}

export function googleLinked(data: LifeData): boolean {
  return data.connections.some((item) => item.provider === "google_calendar" && item.status === "connected");
}

export function lastFeedSync(data: LifeData): string | null {
  return feed(data)?.last_sync ?? null;
}

export function saveCalendarLinks(draft: LifeData, links: CalendarLink[]) {
  draft.settings.prefs.calendars = links;
  draft.settings.ical_url = "";
  const row = feed(draft);
  const next = { status: links.length ? "connected" as const : "disconnected" as const, last_sync: links.length ? nowIso() : null, updated_at: nowIso() };
  if (row) Object.assign(row, next);
  else draft.connections.push({ id: "ical", provider: "ical", detail: "", ...next });
}

/** Makes the saved events match the linked calendars: new ones in, moved ones moved, deleted ones gone. */
export function mergeFeed(draft: LifeData, events: ParsedEvent[], from: string, complete = true) {
  const known = new Map(draft.calendar_events.filter((row) => row.external_id).map((row) => [row.external_id, row]));
  const seen = new Set<string>();
  for (const event of events) {
    if (seen.has(event.uid)) continue;
    seen.add(event.uid);
    const next = { title: event.title, date: event.date, start: event.start, end: event.end, location: event.location };
    const row = known.get(event.uid);
    if (!row) draft.calendar_events.push({ id: uid(), ...next, source: "ical", external_id: event.uid, updated_at: nowIso() });
    else if (row.source !== "ical" || row.title !== next.title || row.date !== next.date || row.start !== next.start || row.end !== next.end || row.location !== next.location) Object.assign(row, next, { source: "ical", updated_at: nowIso() });
  }
  // When a calendar could not be read, its plans stay as they were.
  if (!complete) return;
  draft.calendar_events = draft.calendar_events.filter((row) => row.source !== "ical" || row.date < from || (row.external_id !== null && seen.has(row.external_id)));
}
