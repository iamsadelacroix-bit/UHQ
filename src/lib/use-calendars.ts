"use client";

import { useCallback, useEffect } from "react";
import { apiFetch } from "./api-client";
import { calendarLinks, feedRange, lastFeedSync, mergeFeed, saveCalendarLinks } from "./calendar-feed";
import { useToday } from "./clock";
import type { ParsedEvent } from "./ics";
import { useLife } from "./store";
import type { CalendarLink } from "./types";

const HOUR = 60 * 60 * 1000;
let running = false;
let lastTry = 0;

/** Reads every linked calendar and saves them together. Answers with a problem in plain words, or "". */
export function useCalendarSync() {
  const { update } = useLife();
  const { today, zone } = useToday();
  return useCallback(async (links: CalendarLink[]): Promise<string> => {
    const events: ParsedEvent[] = [];
    const named: CalendarLink[] = [];
    for (const link of links) {
      const response = await apiFetch("/api/calendar/ical", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: link.url, zone }) }).catch(() => null);
      if (!response) return "No connection. Try again when you are online.";
      const payload = await response.json().catch(() => null);
      if (!response.ok || !Array.isArray(payload?.events)) return link.name ? `“${link.name}” could not be read just now.` : "That link did not open a calendar. Check that Public Calendar is on, then copy the link again.";
      events.push(...payload.events);
      named.push({ url: link.url, name: link.name || payload.name || "My calendar" });
    }
    update((draft) => {
      mergeFeed(draft, events, feedRange(today).from);
      saveCalendarLinks(draft, named);
    });
    return "";
  }, [today, update, zone]);
}

/** Keeps linked calendars fresh whenever the app is opened, at most once an hour. */
export function CalendarRefresh() {
  const { data, ready, canWrite, mode, offline } = useLife();
  const { now } = useToday();
  const sync = useCalendarSync();
  const links = calendarLinks(data);
  const last = Date.parse(lastFeedSync(data) ?? "") || 0;
  const due = ready && (canWrite || mode === "demo") && !offline && links.length > 0 && now.getTime() - last > HOUR;
  useEffect(() => {
    if (!due || running || Date.now() - lastTry < 10 * 60 * 1000 || document.visibilityState !== "visible") return;
    running = true;
    lastTry = Date.now();
    void sync(links).finally(() => { running = false; });
  }, [due, links, sync]);
  return null;
}
