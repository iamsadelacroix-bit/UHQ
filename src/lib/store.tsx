"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { apiGet, apiSend } from "./api-client";
import { computeAlerts } from "./alerts";
import { resolveTimeZone, todayISO } from "./dates";
import { applyDataPatch, diffLifeData, mergePatches, patchIsEmpty, type DataPatch } from "./diff";
import { emptyData } from "./empty";
import { normalizeLifeData } from "./normalize";
import { nowIso, uid } from "./ids";
import { sampleData } from "./sample";
import { applyDesignVars } from "./theme";
import { createClient } from "./supabase/client";
import type { LifeData } from "./types";

const DEMO_KEY = "lifehq.demo.v6";
const QUEUE_KEY = "lifehq.patch.v1";
const CACHE_KEY = "lifehq.cache.v1";

type Mode = "demo" | "production" | "blocked";

interface StoreValue {
  ready: boolean;
  mode: Mode;
  blockedReason: string | null;
  data: LifeData;
  offline: boolean;
  pending: boolean;
  paused: boolean;
  error: string | null;
  canWrite: boolean;
  update: (recipe: (draft: LifeData) => void) => void;
  replace: (next: LifeData) => void;
  refresh: () => Promise<void>;
  resetDemo: (withSample: boolean) => void;
  signOut: () => Promise<void>;
}

const StoreContext = createContext<StoreValue | null>(null);

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function loadLocal(key: string): LifeData | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as LifeData) : null;
  } catch {
    return null;
  }
}

function loadPatch(): DataPatch | null {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as DataPatch) : null;
  } catch {
    return null;
  }
}

async function clearPrivateCaches() {
  localStorage.removeItem(CACHE_KEY);
  localStorage.removeItem(QUEUE_KEY);
  if ("caches" in window) {
    const keys = await caches.keys();
    await Promise.all(keys.map((key) => caches.delete(key)));
  }
  const registration = await navigator.serviceWorker?.getRegistration();
  registration?.active?.postMessage({ type: "CLEAR_PRIVATE" });
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<Mode>("demo");
  const [blockedReason, setBlockedReason] = useState<string | null>(null);
  const [data, setData] = useState<LifeData>(emptyData());
  const [offline, setOffline] = useState(false);
  const [pending, setPending] = useState(false);
  const [paused, setPaused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [canWrite, setCanWrite] = useState(false);

  const dataRef = useRef(data);
  const baselineRef = useRef<LifeData | null>(null);
  const loadedRef = useRef(false);
  const modeRef = useRef<Mode>("demo");
  const savingRef = useRef(false);
  const queuedRef = useRef<DataPatch | null>(null);
  const flushRef = useRef<() => Promise<void>>(async () => undefined);
  const editEpoch = useRef(0);

  const persistLocal = useCallback((next: LifeData, key: string) => {
    localStorage.setItem(key, JSON.stringify(next));
  }, []);

  const flush = useCallback(async () => {
    if (modeRef.current !== "production" || !loadedRef.current || savingRef.current) return;
    const patch = queuedRef.current;
    if (!patch || patchIsEmpty(patch)) return;
    if (!navigator.onLine) {
      localStorage.setItem(QUEUE_KEY, JSON.stringify(patch));
      setPending(true);
      setOffline(true);
      return;
    }
    savingRef.current = true;
    queuedRef.current = null;
    const savingFrom = clone(dataRef.current);
    try {
      const response = await apiSend("/api/data", "PATCH", patch, true);
      if (!response.ok) throw new Error("save failed");
      baselineRef.current = savingFrom;
      const leftover = diffLifeData(baselineRef.current, dataRef.current);
      if (patchIsEmpty(leftover)) {
        queuedRef.current = null;
        localStorage.removeItem(QUEUE_KEY);
      } else {
        queuedRef.current = leftover;
        localStorage.setItem(QUEUE_KEY, JSON.stringify(leftover));
      }
      setPending(Boolean(queuedRef.current));
      setError(null);
    } catch {
      queuedRef.current = queuedRef.current ? mergePatches(patch, queuedRef.current) : patch;
      localStorage.setItem(QUEUE_KEY, JSON.stringify(queuedRef.current));
      setPending(true);
      setOffline(!navigator.onLine);
    } finally {
      savingRef.current = false;
      if (queuedRef.current && navigator.onLine) void flushRef.current();
    }
  }, []);

  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  const refresh = useCallback(async () => {
    const status = await apiGet<{ mode?: string; reason?: string }>("/api/mode").catch(() => ({ mode: "demo", reason: "" }));
    if (status.mode === "blocked") {
      setMode("blocked");
      modeRef.current = "blocked";
      setBlockedReason(status.reason ?? "Life HQ is closed until the owner is configured.");
      setReady(true);
      return;
    }
    if (status.mode === "demo") {
      setMode("demo");
      modeRef.current = "demo";
      loadedRef.current = true;
      setCanWrite(true);
      const existing = normalizeLifeData(loadLocal(DEMO_KEY) ?? sampleData());
      existing.alerts = computeAlerts(existing, todayISO(new Date(), resolveTimeZone(existing.settings.prefs.timezone)));
      persistLocal(existing, DEMO_KEY);
      dataRef.current = existing;
      setData(existing);
      setReady(true);
      return;
    }
    setMode("production");
    modeRef.current = "production";
    const supabase = createClient();
    if (!supabase) {
      setError("Could not start the database connection.");
      setCanWrite(false);
      setReady(true);
      return;
    }
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) {
      setReady(true);
      return;
    }
    if (savingRef.current || queuedRef.current) {
      setReady(true);
      return;
    }
    const started = editEpoch.current;
    const response = await apiSend("/api/data", "GET");
    if (response.status === 503) {
      setPaused(true);
      loadedRef.current = false;
      setCanWrite(false);
      const cached = loadLocal(CACHE_KEY);
      if (cached) {
        const normalized = normalizeLifeData(cached);
        dataRef.current = normalized;
        setData(normalized);
      }
      setReady(true);
      return;
    }
    if (!response.ok) {
      loadedRef.current = false;
      setCanWrite(false);
      const cached = loadLocal(CACHE_KEY);
      if (cached) {
        const normalized = normalizeLifeData(cached);
        dataRef.current = normalized;
        setData(normalized);
        setOffline(true);
        setError("Couldn't load Life HQ. Showing the last saved copy. Changes stay paused until a full load succeeds.");
      } else {
        setError("Couldn't load Life HQ. Try again.");
      }
      setReady(true);
      return;
    }
    const payload = normalizeLifeData((await response.json()) as LifeData);
    if (!payload || !Array.isArray(payload.tasks) || !payload.settings) {
      loadedRef.current = false;
      setCanWrite(false);
      setError("Couldn't load Life HQ. The saved copy was left unchanged.");
      setReady(true);
      return;
    }
    if (started !== editEpoch.current || savingRef.current || queuedRef.current) {
      setReady(true);
      return;
    }
    const queued = loadPatch();
    const visible = queued ? normalizeLifeData(applyDataPatch(payload, queued)) : payload;
    visible.alerts = computeAlerts(visible, todayISO(new Date(), resolveTimeZone(visible.settings.prefs.timezone)));
    persistLocal(visible, CACHE_KEY);
    baselineRef.current = clone(payload);
    dataRef.current = visible;
    loadedRef.current = true;
    setCanWrite(true);
    setData(visible);
    setPaused(false);
    setOffline(false);
    setError(null);
    setReady(true);
    if (queued) {
      queuedRef.current = queued;
      setPending(true);
      void flush();
    }
  }, [flush, persistLocal]);

  useEffect(() => {
    const timerStart = window.setTimeout(() => {
      void refresh();
    }, 0);
    const onOnline = () => {
      setOffline(false);
      void flush();
    };
    const onOffline = () => setOffline(true);
    const onHide = () => {
      void flush();
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("pagehide", onHide);
    const offlineTimer = window.setTimeout(() => setOffline(!navigator.onLine), 0);
    const timer = window.setInterval(() => {
      if (navigator.onLine) void refresh();
    }, 60000);
    return () => {
      window.clearTimeout(timerStart);
      window.clearTimeout(offlineTimer);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("pagehide", onHide);
      window.clearInterval(timer);
    };
  }, [flush, refresh]);

  useEffect(() => {
    const root = document.documentElement;
    const design = data.settings.prefs?.design;
    let look = design?.look || (data.settings.theme === "dark" ? "midnight" : "atelier");
    const signedIn = mode === "demo" || (mode === "production" && canWrite);
    if (!signedIn) {
      try {
        const stored = window.localStorage.getItem("lifehq.look");
        if (stored === "midnight" || stored === "stickers" || stored === "atelier") look = stored;
        else if (window.matchMedia("(prefers-color-scheme: dark)").matches) look = "midnight";
      } catch { /* private mode */ }
    }
    root.dataset.theme = look === "custom" ? "atelier" : look;
    root.style.colorScheme = look === "midnight" || data.settings.theme === "dark" ? "dark" : "light";
    if (signedIn) {
      try { window.localStorage.setItem("lifehq.look", look === "custom" ? "atelier" : look); } catch { /* private mode */ }
    }
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.setAttribute("content", look === "midnight" || data.settings.theme === "dark" ? "#0E0D0B" : "#F4F3F0");
    if (!design) return;
    root.dataset.font = design.font;
    root.dataset.card = design.card;
    root.dataset.density = design.density;
    root.dataset.background = design.background;
    if (look === "custom") applyDesignVars(root, design, "light");
    else {
      for (const name of ["--page", "--ink", "--surface", "--brand", "--muted", "--line", "--bg-canvas", "--ink-primary", "--bg-surface", "--brand-deep"]) {
        root.style.removeProperty(name);
      }
    }
  }, [data.settings.theme, data.settings.prefs, mode, canWrite]);

  const commit = useCallback(
    (next: LifeData) => {
      if (modeRef.current !== "demo" && (!loadedRef.current || !baselineRef.current)) {
        setError((current) => current || "Changes are paused until Life HQ finishes loading.");
        return;
      }
      next.settings.updated_at = nowIso();
      next.alerts = computeAlerts(next, todayISO(new Date(), resolveTimeZone(next.settings.prefs.timezone)));
      editEpoch.current += 1;
      dataRef.current = next;
      setData(next);
      if (modeRef.current === "demo") {
        persistLocal(next, DEMO_KEY);
        return;
      }
      const baseline = baselineRef.current;
      if (!baseline) {
        setError((current) => current || "Changes are paused until Life HQ finishes loading.");
        return;
      }
      persistLocal(next, CACHE_KEY);
      const patch = diffLifeData(baseline, next);
      queuedRef.current = queuedRef.current ? mergePatches(queuedRef.current, patch) : patch;
      localStorage.setItem(QUEUE_KEY, JSON.stringify(queuedRef.current));
      setPending(true);
      void flush();
    },
    [flush, persistLocal],
  );

  const update = useCallback(
    (recipe: (draft: LifeData) => void) => {
      const draft = clone(dataRef.current);
      recipe(draft);
      commit(draft);
    },
    [commit],
  );

  const replace = useCallback((next: LifeData) => commit(clone(next)), [commit]);

  const resetDemo = useCallback(
    (withSample: boolean) => {
      const next = withSample ? sampleData() : emptyData();
      next.settings.setup_completed = withSample;
      persistLocal(next, DEMO_KEY);
      dataRef.current = next;
      setData(next);
    },
    [persistLocal],
  );

  const signOut = useCallback(async () => {
    if (modeRef.current === "production" && loadedRef.current) {
      const deadline = Date.now() + 8000;
      while (Date.now() < deadline && (savingRef.current || (queuedRef.current && !patchIsEmpty(queuedRef.current)))) {
        await flush();
        if (savingRef.current || (queuedRef.current && !patchIsEmpty(queuedRef.current))) {
          await new Promise((resolve) => window.setTimeout(resolve, 40));
        }
      }
      if (queuedRef.current && !patchIsEmpty(queuedRef.current)) {
        setError("Couldn't save the latest changes. Stay signed in and try again.");
        setPending(true);
        return;
      }
    }
    const supabase = createClient();
    await supabase?.auth.signOut();
    await clearPrivateCaches();
    window.location.replace("/sign-in");
  }, [flush]);

  const value = useMemo(
    () => ({ ready, mode, blockedReason, data, offline, pending, paused, error, canWrite, update, replace, refresh, resetDemo, signOut }),
    [ready, mode, blockedReason, data, offline, pending, paused, error, canWrite, update, replace, refresh, resetDemo, signOut],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useLife() {
  const value = useContext(StoreContext);
  if (!value) throw new Error("Store missing");
  return value;
}

export function touch<T extends { updated_at: string }>(record: T): T {
  return { ...record, updated_at: nowIso() };
}

export function rememberEdit(data: LifeData, table: string, recordId: string, snapshot: unknown) {
  data.edit_history.unshift({
    id: uid(),
    table_name: table,
    record_id: recordId,
    snapshot,
    saved_at: nowIso(),
  });
  const cutoff = Date.now() - 30 * 86400000;
  data.edit_history = data.edit_history.filter((item) => new Date(item.saved_at).getTime() >= cutoff).slice(0, 200);
}
