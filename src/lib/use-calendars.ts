"use client";

import { useCallback, useEffect, useEffectEvent } from "react";
import { apiFetch } from "./api-client";
import { calendarLinks, feedRange, lastFeedSync, mergeFeed, saveCalendarLinks } from "./calendar-feed";
import { useToday } from "./clock";
import type { ParsedEvent } from "./ics";
import { useLife } from "./store";
import type { CalendarLink } from "./types";

const MINUTE = 60 * 1000;
/** Opening the app always looks for changes. While it stays open it looks again every few minutes. */
const ON_OPEN = MINUTE;
const WHILE_OPEN = 5 * MINUTE;
let running = false;
let lastTry = 0;

/** Reads every linked calendar and saves them together. Answers with a problem in plain words, or "". */
export function useCalendarSync() {
  const { update } = useLife();
  const { today, zone } = useToday();
  return useCallback(async (links: CalendarLink[]): Promise<string> => {
    lastTry = Date.now();
    const read = await Promise.all(links.map(async (link) => {
      const response = await apiFetch("/api/calendar/ical", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: link.url, zone }) }).catch(() => null);
      const payload = await response?.json().catch(() => null);
      if (!response?.ok || !Array.isArray(payload?.events)) return { link, reached: Boolean(response), events: null };
      const events = payload.events as ParsedEvent[];
      const ahead = events.filter((event) => event.date >= today);
      const next = ahead[0] && { title: ahead[0].title, date: ahead[0].date, start: ahead[0].start };
      return { link: { url: link.url, name: link.name || payload.name || "My calendar", coming: ahead.length, next }, reached: true, events };
    }));
    const missed = read.filter((item) => !item.events);
    if (missed.some((item) => !item.reached)) return "No connection. Try again when you are online.";
    if (missed.some((item) => !item.link.name)) return "That link did not open a calendar. Check that Public Calendar is on, then copy the link again.";
    if (read.length && missed.length === read.length) return `“${missed[0].link.name}” could not be read just now.`;
    update((draft) => {
      mergeFeed(draft, read.flatMap((item) => item.events ?? []), feedRange(today).from, !missed.length);
      saveCalendarLinks(draft, read.map((item) => item.link));
    });
    return missed.length ? `“${missed[0].link.name}” could not be read just now. The rest is up to date.` : "";
  }, [today, update, zone]);
}

/** Keeps linked calendars fresh: every time the app is opened, and every few minutes while it is. */
export function CalendarRefresh() {
  const { data, ready, canWrite, mode, offline } = useLife();
  const sync = useCalendarSync();
  const links = calendarLinks(data);
  const last = Date.parse(lastFeedSync(data) ?? "") || 0;
  const able = ready && (canWrite || mode === "demo") && !offline && links.length > 0;
  const check = useEffectEvent((age: number) => {
    if (!able || running || document.visibilityState !== "visible" || Date.now() - Math.max(last, lastTry) < age) return;
    running = true;
    void sync(links).finally(() => { running = false; });
  });
  useEffect(() => {
    if (!able) return;
    const opened = () => check(ON_OPEN);
    opened();
    const timer = window.setInterval(() => check(WHILE_OPEN), MINUTE);
    document.addEventListener("visibilitychange", opened);
    window.addEventListener("focus", opened);
    window.addEventListener("pageshow", opened);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", opened);
      window.removeEventListener("focus", opened);
      window.removeEventListener("pageshow", opened);
    };
  }, [able]);
  return null;
}
