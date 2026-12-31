"use client";

import { useEffect, useSyncExternalStore } from "react";
import { deviceTimeZone, nowTime, resolveTimeZone, setClientTimeZone, todayISO } from "./dates";
import { useLife } from "./store";

function pinnedInstant(zone: string): Date | null {
  if (typeof window === "undefined") return null;
  const raw = new URLSearchParams(window.location.search).get("time");
  if (!raw || !/^\d{1,2}:\d{2}$/.test(raw)) return null;
  const [hour, minute] = raw.split(":").map(Number);
  if (hour > 23 || minute > 59) return null;
  const date = todayISO(new Date(), zone);
  const want = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  let utc = Date.parse(`${date}T${want}:00Z`);
  for (let i = 0; i < 4; i += 1) {
    const shownDate = todayISO(new Date(utc), zone);
    const shownTime = nowTime(new Date(utc), zone);
    if (shownDate === date && shownTime === want) return new Date(utc);
    const shownMinutes = Number(shownTime.slice(0, 2)) * 60 + Number(shownTime.slice(3, 5));
    const wantMinutes = hour * 60 + minute;
    const dayShift = shownDate < date ? 24 * 60 : shownDate > date ? -24 * 60 : 0;
    utc += (wantMinutes - shownMinutes + dayShift) * 60000;
  }
  return new Date(utc);
}

interface ClockValue {
  now: Date;
  zone: string;
}

const listeners = new Set<() => void>();
let snapshot: ClockValue = { now: new Date(), zone: resolveTimeZone() };

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return snapshot;
}

function publish(now: Date, zone: string) {
  snapshot = { now, zone };
  setClientTimeZone(zone);
  emit();
}

export function ClockProvider({ children }: { children: React.ReactNode }) {
  const { data, ready, canWrite, update, refresh } = useLife();
  const zone = resolveTimeZone(data.settings.prefs.timezone);

  useEffect(() => {
    publish(pinnedInstant(zone) ?? new Date(), zone);
  }, [zone]);

  useEffect(() => {
    if (!ready || !canWrite || data.settings.prefs.timezone) return;
    const detected = deviceTimeZone();
    update((draft) => {
      if (!draft.settings.prefs.timezone) draft.settings.prefs.timezone = detected;
    });
  }, [ready, canWrite, data.settings.prefs.timezone, update]);

  useEffect(() => {
    let day = todayISO(new Date(), zone);
    const sync = (reload: boolean) => {
      const next = pinnedInstant(zone) ?? new Date();
      publish(next, zone);
      const current = todayISO(next, zone);
      if (reload || current !== day) {
        day = current;
        void refresh();
      }
    };
    const tick = () => sync(false);
    const resume = () => {
      sync(true);
      void navigator.serviceWorker?.getRegistration().then((registration) => registration?.update()).catch(() => undefined);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") resume();
    };
    const timer = window.setInterval(tick, 10000);
    document.addEventListener("visibilitychange", onVisible);
    document.addEventListener("resume", resume);
    window.addEventListener("pageshow", resume);
    window.addEventListener("focus", resume);
    window.addEventListener("online", resume);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      document.removeEventListener("resume", resume);
      window.removeEventListener("pageshow", resume);
      window.removeEventListener("focus", resume);
      window.removeEventListener("online", resume);
    };
  }, [refresh, zone]);

  return children;
}

export function useClock(): ClockValue {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useToday() {
  const { now, zone } = useClock();
  return {
    now,
    zone,
    today: todayISO(now, zone),
    clock: nowTime(now, zone),
  };
}
