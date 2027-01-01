"use client";

import Link from "next/link";
import { Check, ChevronRight, Coffee, Droplet, Pencil, Sparkles, Sun, Wallet, X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { addDays, formatClock, formatShort, formatTime, greeting, minutesUntil, nowTime, timeToMinutes, todayISO } from "@/lib/dates";
import { useClock } from "@/lib/clock";
import { checkinStreak } from "@/lib/habits";
import { nowIso, uid } from "@/lib/ids";
import { beautyDueSoon, careThisWeek } from "@/lib/life";
import { BRIEFING_NAMES, briefingTypeForClock, generateBriefing } from "@/lib/briefings";
import { daySchedule, endMinutes, itemHref, openItems } from "@/lib/day";
import { mealTypeForClock } from "@/lib/meals";
import { formatMoney, nextPayday, parseAmount, safeToSpend, unpaidBills, spendingAccountId } from "@/lib/money";
import { useLife } from "@/lib/store";
import { toggleTask as toggleTaskIn } from "@/lib/tasks";
import type { Meal, MealType } from "@/lib/types";
import type { CaptureItem } from "@/lib/capture";
import { CalendarConnect } from "../calendar-connect";
import { DaySheet } from "../day-sheet";
import { HabitTiles } from "../habits";
import { PhotoLog } from "../photo-log";
import { SpendSetupForm } from "../spend-setup";
import { EditPanel } from "../edit-panel";
import { StickerLayer, StickerTray } from "../stickers";
import { Button, Field, Modal, inputClass } from "../ui";

const MOODS = [
  { value: 1, label: "Low" },
  { value: 2, label: "Tired" },
  { value: 3, label: "Okay" },
  { value: 4, label: "Calm" },
  { value: 5, label: "Radiant" },
];

const MEAL_TYPES: MealType[] = ["breakfast", "lunch", "dinner", "snack"];

function kicker(today: string, clock: string, midnight: boolean) {
  const date = new Date(`${today}T12:00:00Z`);
  const weekday = date.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
  const month = date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  return midnight ? `${weekday} · ${month}` : `${weekday} · ${month} · ${clock}`;
}

function subscribeWide(callback: () => void) {
  const media = window.matchMedia("(min-width: 900px)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function splitCountdown(start: string | null | undefined, clock: string) {
  const mins = Math.max(0, minutesUntil(start, clock) ?? 0);
  return { hours: Math.floor(mins / 60), minutes: mins % 60 };
}

function untilTomorrow(start: string, clock: string) {
  const mins = 24 * 60 + (minutesUntil(start, clock) ?? 0);
  return { hours: Math.floor(mins / 60), minutes: mins % 60 };
}

export function TodayScreen() {
  const { data, update } = useLife();
  const { now, zone } = useClock();
  const wide = useSyncExternalStore(subscribeWide, () => window.matchMedia("(min-width: 900px)").matches, () => false);
  const today = todayISO(now, zone);
  const clock = nowTime(now, zone);
  const name = data.settings.display_name || "there";
  const look = data.settings.prefs.design.look;
  const midnight = look === "midnight";
  const scrapbook = look === "stickers";
  const schedule = daySchedule(data, today, clock);
  const upcoming = schedule.later.filter((item) => !item.done && !item.missed);
  const current = schedule.now.at(-1) ?? null;
  const next = current ?? upcoming[0] ?? null;
  const later = current ? upcoming[0] : upcoming[1] ?? null;
  const tomorrow = addDays(today, 1);
  const tomorrowItems = [
    ...data.calendar_events.filter((event) => event.date === tomorrow).map((event) => ({ id: event.id, title: event.title, start: event.start, meta: event.location || "Calendar", kind: "event" as const })),
    ...data.appointments.filter((item) => item.date === tomorrow).map((item) => ({ id: item.id, title: item.title, start: item.start, meta: item.place || item.kind, kind: "appointment" as const })),
    ...data.tasks.filter((task) => !task.done && task.date === tomorrow && task.start).map((item) => ({ id: item.id, title: item.title, start: item.start, meta: "Task", kind: "task" as const })),
  ].sort((a, b) => (a.start ?? "").localeCompare(b.start ?? ""));
  const priorities = data.priorities.find((item) => item.date === today);
  const priorityTasks = (priorities?.task_ids ?? []).map((id) => data.tasks.find((task) => task.id === id)).filter(Boolean);
  const doneCount = priorityTasks.filter((task) => task?.done).length;
  const spend = safeToSpend(data, today);
  const payday = nextPayday(data.settings, today);
  const billsSoon = unpaidBills(data.bills, today).filter((bill) => bill.due <= addDays(today, 3));
  const checkin = data.checkins.find((item) => item.date === today);
  const waterLogs = data.water_logs.filter((item) => item.date === today).sort((a, b) => a.time.localeCompare(b.time));
  const water = waterLogs.reduce((sum, item) => sum + item.amount, 0);
  const meals = data.meals.filter((item) => item.date === today);
  const lastMeal = meals[0];
  const todaySpends = data.transactions.filter((item) => item.date === today && item.source === "manual" && item.amount < 0);
  const hide = data.settings.hide_amounts;
  const streak = checkinStreak(data.checkins.map((item) => item.date), today);
  const due = beautyDueSoon(data.beauty_items, today).slice(0, 3);
  const care = careThisWeek(data, today);
  const goals = data.goals.filter((goal) => goal.pinned).slice(0, 2);
  const notes = data.brain_dump.filter((item) => !item.done).slice(0, 2);
  const appointments = data.appointments.filter((item) => item.date >= today).sort((a, b) => `${a.date}${a.start ?? ""}`.localeCompare(`${b.date}${b.start ?? ""}`)).slice(0, 3);
  const briefingType = briefingTypeForClock(clock);
  const briefingPreview = generateBriefing(data, briefingType, today, clock).split("\n").slice(0, 2).join(" ");
  const unread = data.briefings.some((item) => item.date === today && !item.read_at);
  const yesterdayOpen = openItems(data, addDays(today, -1)).length;
  const todayOpen = openItems(data, today).length;
  const checking = data.accounts.find((account) => account.type === "checking");
  const [dayOpen, setDayOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const calendarLinked = data.calendar_events.length > 0 || data.connections.some((item) => (item.provider === "google_calendar" || item.provider === "ical") && item.status === "connected");
  const hiddenCards = data.settings.prefs.hiddenCards ?? [];
  const [moodOpen, setMoodOpen] = useState(false);
  const [spendOpen, setSpendOpen] = useState(false);
  const [spendAmount, setSpendAmount] = useState("");
  const [spendNote, setSpendNote] = useState("");
  const [spendProblem, setSpendProblem] = useState("");
  const [editingSpend, setEditingSpend] = useState<string | null>(null);
  const [mealOpen, setMealOpen] = useState(false);
  const [mealText, setMealText] = useState("");
  const [mealType, setMealType] = useState<MealType>("lunch");
  const [editingMeal, setEditingMeal] = useState<Meal | null>(null);
  const [editingWater, setEditingWater] = useState<string | null>(null);
  const [waterAmount, setWaterAmount] = useState("1");
  const [quick, setQuick] = useState("");
  const [toast, setToast] = useState("");
  const [undo, setUndo] = useState<{ label: string; restore: () => void } | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!toast || undo) return;
    const timer = window.setTimeout(() => setToast(""), 1800);
    return () => window.clearTimeout(timer);
  }, [toast, undo]);

  useEffect(() => {
    if (!undo) return;
    const timer = window.setTimeout(() => setUndo(null), 5000);
    return () => window.clearTimeout(timer);
  }, [undo]);

  const brief = [
    spend.amount == null ? "Set payday to see safe to spend" : `${formatMoney(spend.overBy ? 0 : spend.amount, hide)} safe to spend`,
    streak > 1 ? `${streak}-day streak` : null,
  ].filter(Boolean).join(" · ");

  const heroState = current ? "now" : next ? "next" : "clear";
  const minutesLeft = current ? Math.max(0, endMinutes(current) - (timeToMinutes(clock) ?? 0)) : 0;
  const parts = current ? { hours: Math.floor(minutesLeft / 60), minutes: minutesLeft % 60 } : next ? splitCountdown(next.start, clock) : null;
  const clearWait = !next && tomorrowItems[0]?.start ? untilTomorrow(tomorrowItems[0].start, clock) : null;

  function showUndo(label: string, restore: () => void) {
    setToast("");
    setUndo({ label, restore });
  }

  function toggleTask(id: string) {
    update((draft) => toggleTaskIn(draft, id, today));
  }

  function addWater() {
    const id = uid();
    const nextCount = water + 1;
    update((draft) => {
      draft.water_logs.push({ id, date: today, time: clock, amount: 1, updated_at: nowIso() });
    });
    showUndo(`Water ${nextCount}/${data.settings.water_goal}`, () => {
      update((draft) => {
        draft.water_logs = draft.water_logs.filter((item) => item.id !== id);
      });
    });
  }

  function removeWater() {
    if (water <= 0) return;
    const last = [...waterLogs].sort((a, b) => `${a.time}${a.updated_at}`.localeCompare(`${b.time}${b.updated_at}`)).at(-1);
    if (!last) return;
    const snapshot = { ...last };
    update((draft) => {
      const row = draft.water_logs.find((item) => item.id === last.id);
      if (!row) return;
      if (row.amount > 1) row.amount -= 1;
      else draft.water_logs = draft.water_logs.filter((item) => item.id !== last.id);
    });
    showUndo(`Water ${water - 1}/${data.settings.water_goal}`, () => {
      update((draft) => {
        const row = draft.water_logs.find((item) => item.id === snapshot.id);
        if (row) row.amount = snapshot.amount;
        else draft.water_logs.push(snapshot);
      });
    });
  }

  function logMood(value: number, label: string) {
    const previous = checkin ? { ...checkin } : null;
    update((draft) => {
      const existing = draft.checkins.find((item) => item.date === today);
      if (existing) existing.mood = value;
      else draft.checkins.push({ id: uid(), date: today, mood: value, energy: 3, sleep_hours: 0, water, exercise_min: 0, note: "", extras: {}, updated_at: nowIso() });
    });
    setMoodOpen(false);
    showUndo(`Mood ${label}`, () => {
      update((draft) => {
        if (previous) {
          const existing = draft.checkins.find((item) => item.id === previous.id);
          if (existing) Object.assign(existing, previous);
        } else {
          draft.checkins = draft.checkins.filter((item) => item.date !== today);
        }
      });
    });
  }

  function openMeal(meal?: Meal) {
    setEditingMeal(meal ?? null);
    setMealText(meal?.description ?? "");
    setMealType(meal?.type ?? mealTypeForClock(clock));
    setMealOpen(true);
  }

  function saveMeal() {
    const description = mealText.trim();
    if (!description) return;
    if (editingMeal) {
      const id = editingMeal.id;
      update((draft) => {
        const row = draft.meals.find((item) => item.id === id);
        if (!row) return;
        row.description = description;
        row.type = mealType;
        row.updated_at = nowIso();
      });
      setMealOpen(false);
      setToast("Meal updated");
      return;
    }
    const id = uid();
    update((draft) => {
      draft.meals.unshift({ id, date: today, time: clock, type: mealType, description, favorite_id: null, updated_at: nowIso() });
    });
    setMealOpen(false);
    setMealText("");
    showUndo(`${description} logged`, () => {
      update((draft) => {
        draft.meals = draft.meals.filter((item) => item.id !== id);
      });
    });
  }

  function deleteMeal(id: string) {
    const snapshot = data.meals.find((item) => item.id === id);
    if (!snapshot) return;
    update((draft) => {
      draft.meals = draft.meals.filter((item) => item.id !== id);
    });
    showUndo("Meal removed", () => {
      update((draft) => {
        if (!draft.meals.some((item) => item.id === snapshot.id)) draft.meals.unshift(snapshot);
      });
    });
  }

  function openSpend(id?: string) {
    const row = id ? data.transactions.find((item) => item.id === id) : null;
    setEditingSpend(row?.id ?? null);
    setSpendAmount(row ? String(Math.abs(row.amount)) : "");
    setSpendNote(row?.description ?? "");
    setSpendOpen(true);
  }

  function logSpend() {
    const amount = parseAmount(spendAmount);
    if (!amount) return setSpendProblem("Type the amount you spent, like 12.50.");
    setSpendProblem("");
    if (editingSpend) {
      const id = editingSpend;
      update((draft) => {
        const row = draft.transactions.find((item) => item.id === id);
        if (!row) return;
        row.amount = -amount;
        row.description = spendNote.trim() || "Quick spend";
        row.updated_at = nowIso();
      });
      setSpendOpen(false);
      setToast(`Updated ${formatMoney(amount, hide)}`);
      return;
    }
    const id = uid();
    update((draft) => {
      draft.transactions.unshift({
        id,
        account_id: spendingAccountId(draft.accounts),
        date: today,
        description: spendNote.trim() || "Quick spend",
        amount: -amount,
        category: "Other",
        pending: false,
        source: "manual",
        import_hash: uid(),
        plaid_transaction_id: null,
        updated_at: nowIso(),
      });
    });
    setSpendOpen(false);
    showUndo(`Logged ${formatMoney(amount, hide)}`, () => {
      update((draft) => {
        draft.transactions = draft.transactions.filter((item) => item.id !== id);
      });
    });
  }

  /** Saves what a photo said straight away, with the same Undo as everything else here. */
  function logPhoto(item: CaptureItem) {
    const id = uid();
    if (item.kind === "expense" && item.amount) {
      const amount = item.amount;
      update((draft) => { draft.transactions.unshift({ id, account_id: spendingAccountId(draft.accounts), date: item.date, description: item.title, amount: -amount, category: item.category ?? "Other", pending: false, source: "manual", import_hash: uid(), plaid_transaction_id: null, updated_at: nowIso() }); });
      setSpendOpen(false);
      showUndo(`${item.title} ${formatMoney(amount, hide)} logged${item.date === today ? "" : ` for ${formatShort(item.date)}`}`, () => update((draft) => { draft.transactions = draft.transactions.filter((row) => row.id !== id); }));
    } else if (item.kind === "meal") {
      update((draft) => { draft.meals.unshift({ id, date: today, time: clock, type: mealType, description: item.title, favorite_id: null, updated_at: nowIso() }); });
      setMealOpen(false);
      showUndo(`${item.title} logged`, () => update((draft) => { draft.meals = draft.meals.filter((row) => row.id !== id); }));
    }
  }

  function deleteSpend(id: string) {
    const snapshot = data.transactions.find((item) => item.id === id);
    if (!snapshot) return;
    update((draft) => {
      draft.transactions = draft.transactions.filter((item) => item.id !== id);
    });
    showUndo("Spend removed", () => {
      update((draft) => {
        if (!draft.transactions.some((item) => item.id === snapshot.id)) draft.transactions.unshift(snapshot);
      });
    });
  }

  const hero = (
    <section className={`${midnight ? "mn-hero" : scrapbook ? "sc-hero" : "next-hero"} dash-card press${wide && !midnight && !scrapbook ? " desk-hero" : ""}`} data-state={heroState}>
      <button type="button" className="hero-tap" aria-label="See your whole day" aria-haspopup="dialog" onClick={() => setDayOpen(true)} />
      {scrapbook ? (
        <>
          <span className="sc-sticker bow" aria-hidden="true"><ScrapSticker kind="bow" /></span>
          <span className="sc-sticker heart" aria-hidden="true"><ScrapSticker kind="heart" /></span>
          <span className="sc-sticker flower" aria-hidden="true"><ScrapSticker kind="flower" /></span>
          <span className="sc-sticker star" aria-hidden="true"><ScrapSticker kind="star" /></span>
        </>
      ) : null}
      {midnight ? (
        <div className="mn-rail" aria-hidden="true">
          <span className="mn-node done" />
          <span className="mn-line" />
          <span className={`mn-node ${current ? "now" : ""}`} />
          <span className="mn-line" />
          <span className="mn-node" />
        </div>
      ) : null}
      <div className={midnight ? "mn-body" : undefined}>
        {scrapbook ? <div className="washi-tape sc-tape" aria-hidden="true" /> : null}
        <div className="next-top">
          <span className="next-kicker">{current ? "Happening now" : "What’s next"}</span>
          <span className="next-time num">{next?.start ? formatTime(next.start) : tomorrowItems[0] ? "Tomorrow" : ""}</span>
        </div>
        {midnight && (clearWait || parts) ? (
          <div className="mn-count">
            <span className="cd-num num">{(current || next ? parts : clearWait)?.hours}h {(current || next ? parts : clearWait)?.minutes}m</span>
            <span className="cd-label">{current ? "left" : next ? "until it starts" : tomorrowItems[0] ? `until ${tomorrowItems[0].title}` : ""}</span>
          </div>
        ) : null}
        <h2 className="next-title">{current ? current.title : next ? next.title : "All clear for tonight"}</h2>
        <p className="next-sub">{current || next ? `${(current ?? next)?.place}` : tomorrowItems[0] ? "Nothing else on today’s calendar" : "Nothing timed is left today"}</p>
        {!midnight && (parts || clearWait) ? (
          <div className="countdown">
            <span className="cd-part"><span className="cd-num num">{(next || current ? parts : clearWait)?.hours}</span><span className="cd-unit">h</span></span>
            <span className="cd-part"><span className="cd-num num">{(next || current ? parts : clearWait)?.minutes}</span><span className="cd-unit">m</span></span>
            <span className="cd-label">{current ? "left in this plan" : next ? "until it starts" : tomorrowItems[0] ? `until ${tomorrowItems[0].title}` : "and the day is open"}</span>
          </div>
        ) : null}
        <div className="next-later">
          <span className="later-dot" />
          <span>{later ? `Later · ${later.title}` : tomorrowItems[0] ? `Tomorrow · ${tomorrowItems[0].title}` : "Nothing else timed"}</span>
          <span className="num">{later?.start ? formatTime(later.start) : tomorrowItems[0]?.start ? formatTime(tomorrowItems[0].start) : ""}</span>
        </div>
        <p className="hero-more">See your whole day <ChevronRight size={16} aria-hidden /></p>
      </div>
    </section>
  );

  const briefingCard = (
    <section className="brief-card" aria-label="Latest briefing">
      <Link href={`/briefings?type=${briefingType === "afternoon" ? "evening" : "morning"}`} className="dash-card press" aria-label="Read full briefing">
        <div className="sec-head tight">
          <h2 className="sec-title sm">Briefing</h2>
          <span className="sec-meta dash-affordance">{unread ? "Unread" : BRIEFING_NAMES[briefingType]} <ChevronRight size={14} aria-hidden /></span>
        </div>
        <p className="brief-card-copy">{briefingPreview}</p>
        <span className="brief-card-link">Read full briefing</span>
      </Link>
      {yesterdayOpen || (todayOpen && briefingType === "afternoon") ? (
        <Link href="/planner" className="brief-fact"><span>Close out {yesterdayOpen ? "yesterday" : "today"}</span><span>{yesterdayOpen || todayOpen} left <ChevronRight size={16} aria-hidden /></span></Link>
      ) : null}
      {calendarLinked ? null : (
        <div className="brief-connect">
          <p className="text-sm">Your calendar isn’t linked yet, so your briefing can’t see your plans.</p>
          <Button variant="soft" onClick={() => setCalendarOpen(true)}>Connect my calendar</Button>
        </div>
      )}
    </section>
  );

  const spendCard = spend.amount == null && !hiddenCards.includes("spend") ? (
    <section className="spend-card" aria-label="Safe to spend setup">
      <p className="text-xs font-bold tracking-[0.12em]">SAFE TO SPEND</p>
      <h2 className="sec-title sm">What can I spend each day?</h2>
      <p className="text-sm">Tell me your payday and monthly bills and I’ll work it out.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button onClick={() => setPlanOpen(true)}>Work it out</Button>
        <Button variant="ghost" onClick={() => update((draft) => { draft.settings.prefs.hiddenCards = [...(draft.settings.prefs.hiddenCards ?? []), "spend"]; })}>Not now</Button>
      </div>
    </section>
  ) : null;

  const vision = data.vision_items.find((item) => item.id === data.settings.prefs.visionPin);
  const visionBanner = vision ? (
    <Link href="/vision" className="vision-banner press" aria-label={`Open Vision Board: ${vision.body || "your picture"}`}>
      {vision.image_url ? <img src={vision.image_url} alt="" /> : <Sparkles size={18} aria-hidden />}
      <span>{vision.body || "What you’re working toward"}</span>
      <ChevronRight size={16} aria-hidden />
    </Link>
  ) : null;

  const logs = (
    <section className={`log-block ${scrapbook ? "sc-logs" : ""}`} aria-label="Quick log">
      <div className="sec-head tight">
        <h2 className="sec-title sm">Quick log</h2>
      </div>
      <div className="log-row">
        <div className="log-btn water log-count">
          <Droplet size={18} aria-hidden />
          <span className="log-name">Water</span>
          <span className="log-val num">{water}/{data.settings.water_goal}</span>
          <span className="log-steps">
            <button type="button" className="log-step press" aria-label="Remove a glass" disabled={water <= 0} onClick={removeWater}>−</button>
            <button type="button" className="log-step press" aria-label="Tap to add a glass" onClick={addWater}>+</button>
          </span>
        </div>
        <button type="button" className={`log-btn mood press ${checkin ? "logged" : ""}`} aria-label="Log mood" onClick={() => setMoodOpen((value) => !value)}>
          <Sun size={18} aria-hidden />
          <span className="log-name">Mood</span>
          <span className="log-val">{MOODS.find((item) => item.value === checkin?.mood)?.label ?? "Log"}</span>
        </button>
        <button type="button" className={`log-btn meal press ${lastMeal ? "logged" : ""}`} aria-label="Log a meal" onClick={() => openMeal()}>
          <Coffee size={18} aria-hidden />
          <span className="log-name">Meal</span>
          <span className="log-val">{lastMeal ? lastMeal.type[0].toUpperCase() + lastMeal.type.slice(1) : "Log"}</span>
        </button>
        <button type="button" className="log-btn spend press" aria-label="Log a spend" onClick={() => openSpend()}>
          <Wallet size={18} aria-hidden />
          <span className="log-name">Spend</span>
          <span className="log-val num">{spend.amount == null ? "Log" : formatMoney(spend.overBy ? 0 : spend.amount, hide)}</span>
        </button>
      </div>
      {moodOpen ? (
        <div className="mood-picker">
          {MOODS.map((item) => (
            <button key={item.value} type="button" className={`mood-opt ${checkin?.mood === item.value ? "on" : ""}`} onClick={() => logMood(item.value, item.label)}>{item.label}</button>
          ))}
        </div>
      ) : null}
      <div className="today-logs" aria-label="Today’s logs">
        {meals.map((meal) => (
          <div key={meal.id} className="today-log-row">
            <span>{meal.description}<em>{meal.type}</em></span>
            <span className="today-log-actions">
              <button type="button" onClick={() => openMeal(meal)}>Edit</button>
              <button type="button" onClick={() => deleteMeal(meal.id)}>Delete</button>
            </span>
          </div>
        ))}
        {waterLogs.map((log) => (
          <div key={log.id} className="today-log-row">
            <span>Water · {log.amount} {log.amount === 1 ? "glass" : "glasses"}<em>{formatTime(log.time)}</em></span>
            <span className="today-log-actions">
              <button type="button" onClick={() => { setEditingWater(log.id); setWaterAmount(String(log.amount)); }}>Edit</button>
              <button type="button" onClick={() => {
                const snapshot = { ...log };
                update((draft) => { draft.water_logs = draft.water_logs.filter((item) => item.id !== log.id); });
                showUndo("Water entry removed", () => update((draft) => { if (!draft.water_logs.some((item) => item.id === snapshot.id)) draft.water_logs.push(snapshot); }));
              }}>Delete</button>
            </span>
          </div>
        ))}
        {checkin ? (
          <div className="today-log-row">
            <span>Mood · {MOODS.find((item) => item.value === checkin.mood)?.label ?? "Logged"}</span>
            <span className="today-log-actions">
              <button type="button" onClick={() => setMoodOpen(true)}>Edit</button>
              <button type="button" onClick={() => {
                const snapshot = { ...checkin };
                update((draft) => { draft.checkins = draft.checkins.filter((item) => item.id !== snapshot.id); });
                showUndo("Mood removed", () => update((draft) => { if (!draft.checkins.some((item) => item.id === snapshot.id)) draft.checkins.push(snapshot); }));
              }}>Delete</button>
            </span>
          </div>
        ) : null}
        {todaySpends.map((item) => (
          <div key={item.id} className="today-log-row">
            <span>{item.description}<em>{formatMoney(Math.abs(item.amount), hide)}</em></span>
            <span className="today-log-actions">
              <button type="button" onClick={() => openSpend(item.id)}>Edit</button>
              <button type="button" onClick={() => deleteSpend(item.id)}>Delete</button>
            </span>
          </div>
        ))}
      </div>
    </section>
  );

  const extraToday = data.tasks.filter((task) => !task.done && (task.date === today || task.due_date === today) && !(priorities?.task_ids ?? []).includes(task.id));
  const priorityBlock = (
    <section className={`prio ${scrapbook ? "sc-prio" : midnight ? "prio-plain" : "prio-card"}`}>
      <Link href="/planner" className="sec-head dash-head press" aria-label="Open priorities">
        <h2 className="sec-title">Top 3 priorities</h2>
        <span className="sec-meta dash-affordance">{doneCount} of {Math.max(priorityTasks.length, 3)} done <ChevronRight size={14} aria-hidden /></span>
      </Link>
      <div className="prio-list">
        {priorityTasks.length ? priorityTasks.map((task) => task ? (
          <div key={task.id} className="task-row">
            <button type="button" className="check-hit" role="checkbox" aria-checked={task.done} aria-label={`Check off ${task.title}`} onClick={(event) => { event.preventDefault(); event.stopPropagation(); toggleTask(task.id); }}>
              <span className={`check-circle ${task.done ? "done" : ""}`}>{task.done ? <Check size={14} /> : null}</span>
            </button>
            <Link href={`/planner?date=${today}&item=${task.id}`} className="task-open press">
              <span>
                <span className={`task-label ${task.done ? "done" : ""}`}>{task.title}</span>
                <span className="task-meta block">{task.done ? (task.completed_at ? `Completed ${formatClock(new Date(task.completed_at), zone)}` : "Completed") : task.start ? formatTime(task.start) : "Due today"}</span>
              </span>
              <ChevronRight className="dash-chevron" size={16} aria-hidden />
            </Link>
          </div>
        ) : null) : <p className="text-sm text-[var(--ink-muted)]">Today is open ✨ Add your first priority when you are ready.</p>}
      </div>
      {priorityTasks.length === 3 && doneCount === 3 ? <div className="celebrate-banner"><strong>All three done.</strong> Enjoy the rest of your day.</div> : null}
    </section>
  );
  const dashboardExtras = (
    <div className="today-more">
      <form className="quiet-add flex gap-2" onSubmit={(event) => {
        event.preventDefault();
        if (!quick.trim()) return;
        update((draft) => {
          draft.tasks.unshift({ id: uid(), title: quick.trim(), notes: "", date: today, start: null, end: null, priority_rank: null, done: false, hub_tag: "personal", repeat_rule: "none", due_date: today, completed_at: null, updated_at: nowIso() });
        });
        setQuick("");
      }}>
        <input className={inputClass} aria-label="Quick add a task" placeholder="Add a task for today" value={quick} onChange={(event) => setQuick(event.target.value)} />
        <Button type="submit">Add</Button>
      </form>
      {extraToday.map((task) => (
        <div key={task.id} className="task-row extra-task">
          <button type="button" className="check-hit" aria-label={`Check off ${task.title}`} onClick={(event) => { event.preventDefault(); event.stopPropagation(); toggleTask(task.id); }}>
            <span className="check-circle" />
          </button>
          <Link href={`/planner?date=${today}&item=${task.id}`} className="task-open press">
            <span className="task-label">{task.title}</span>
            <ChevronRight className="dash-chevron" size={16} aria-hidden />
          </Link>
        </div>
      ))}
    </div>
  );

  return (
    <div className={`relative hub-today page-enter ${scrapbook ? "sc-stage" : ""}`}>
      <StickerLayer pageId="today" editing={editing} />
      {!wide ? <header className="today-head mb-3">
        <div className="today-kicker-row">
          <p className="screen-kicker">{kicker(today, formatClock(now, zone), midnight)}</p>
          <div className="header-actions">
            <Link href="/coach" className="icon-btn accent" aria-label="AI Coach"><Sparkles size={18} />{data.briefings.some((item) => !item.read_at) ? <span className="notif-dot" /> : null}</Link>
            <button className="icon-btn" aria-label={editing ? "Stop editing" : "Edit layout"} onClick={() => setEditing((value) => !value)}>{editing ? <X size={16} /> : <Pencil size={16} />}</button>
          </div>
        </div>
        {midnight ? <div className="mn-bigclock num">{formatClock(now, zone).replace(" AM", "").replace(" PM", "")}</div> : null}
        <h1 className="today-greeting">{greeting(now, zone)}, {midnight ? <em>{name}</em> : name}</h1>
        {scrapbook ? <p className="hand-note today-brief">{greeting(now, zone) === "Good afternoon" ? "calm afternoon, one thing at a time ~" : "a calm day, one thing at a time ~"}</p> : <Link href="/money/budget" className="today-brief dash-row press" aria-label="Open safe to spend">{brief}</Link>}
      </header> : null}

      {!wide ? <div className="grid gap-4">
        {hero}
        {briefingCard}
        {spendCard}
        {scrapbook ? (
          <div className="sticker-row" aria-hidden="true">
            <ScrapSticker kind="matcha" /><ScrapSticker kind="cherry" /><ScrapSticker kind="spark" /><ScrapSticker kind="glasses" />
          </div>
        ) : null}
        {logs}
        {priorityBlock}
        {dashboardExtras}
        <HabitTiles onUndo={showUndo} />
        {visionBanner}
      </div> : null}

      {wide ? <div>
        <header className="mb-5 flex items-end justify-between gap-4">
          <div>
            <p className="screen-kicker">{kicker(today, formatClock(now, zone), false)}</p>
            <h1 className="desk-greeting">{greeting(now, zone)}, {name}</h1>
            <p className="today-brief">{brief}</p>
          </div>
          <button className="pill-btn" onClick={() => setEditing((value) => !value)}>{editing ? "Stop editing" : "Edit layout"}</button>
        </header>
        <div className="desk-grid">
          <div className="desk-col">
            {hero}
            {briefingCard}
            {spendCard}
            {priorityBlock}
            <div className="desk-panel baby">
              <Link href="/home" className="sec-head dash-head press" aria-label="Open Home and Life"><h2 className="sec-title sm">Home & Life</h2><span className="sec-meta dash-affordance">Open <ChevronRight size={14} aria-hidden /></span></Link>
              {care.length ? care.slice(0, 3).map((item) => <Link key={item.id} href="/home" className="desk-line dash-row press"><span>{item.title}</span><span>This week <ChevronRight size={14} aria-hidden /></span></Link>) : <p className="text-sm">A quiet week at home.</p>}
            </div>
            {dashboardExtras}
          </div>
          <div className="desk-col">
            {logs}
            <div className="desk-panel baby">
              <Link href={`/planner?date=${tomorrow}`} className="sec-head dash-head press" aria-label="Open tomorrow in Planner"><h2 className="sec-title sm">Tomorrow</h2><span className="sec-meta dash-affordance">{formatShort(tomorrow)} <ChevronRight size={14} aria-hidden /></span></Link>
              {tomorrowItems.length ? tomorrowItems.slice(0, 3).map((item) => <Link key={item.id} href={itemHref(item.kind, item.id, tomorrow)} className="desk-line dash-row press"><span><strong>{item.start ? formatTime(item.start) : "Anytime"}</strong> {item.title}</span><span>{item.meta} <ChevronRight size={14} aria-hidden /></span></Link>) : <Link href={`/planner?date=${tomorrow}`} className="dash-row press text-sm">Tomorrow is still open.</Link>}
            </div>
            <div className="desk-panel">
              <Link href="/beauty" className="sec-head dash-head press" aria-label="Open Beauty schedule"><h2 className="sec-title sm">Beauty</h2><span className="sec-meta dash-affordance">Upcoming <ChevronRight size={14} aria-hidden /></span></Link>
              {due.length ? due.map((row) => <Link key={row.item.id} href={`/beauty?item=${row.item.id}`} className="desk-line dash-row press"><span>{row.item.name}</span><span>{row.days <= 0 ? "Ready" : `In ${row.days} days`} <ChevronRight size={14} aria-hidden /></span></Link>) : <Link href="/beauty" className="dash-row press text-sm">Nothing due soon.</Link>}
            </div>
            <div className="desk-panel">
              <Link href="/appointments" className="sec-head dash-head press" aria-label="Open Appointments"><h2 className="sec-title sm">Appointments</h2><span className="sec-meta dash-affordance">Next two weeks <ChevronRight size={14} aria-hidden /></span></Link>
              {appointments.length ? appointments.map((item) => <Link key={item.id} href={`/appointments?item=${item.id}`} className="desk-line dash-row press"><span><strong>{item.title}</strong><em className="block text-xs">{formatShort(item.date)}{item.start ? ` · ${formatTime(item.start)}` : ""}{item.place ? ` · ${item.place}` : ""}</em></span><span>{item.kind} <ChevronRight size={14} aria-hidden /></span></Link>) : <Link href="/appointments" className="dash-row press text-sm">No appointments coming up.</Link>}
            </div>
          </div>
          <div className="desk-col">
            <Link href="/money/budget" className="desk-money dash-card press" aria-label="Open safe to spend">
              <p className="text-xs font-bold tracking-wide">SAFE TO SPEND TODAY</p>
              <p className="desk-money-v num">{spend.amount == null ? "—" : formatMoney(spend.overBy ? 0 : spend.amount, hide)}</p>
              <p className="text-sm font-semibold">{payday ? `Next payday ${formatShort(payday)}` : "Set payday to see this"}{checking ? ` · checking ${formatMoney(checking.balance, hide)}` : ""}</p>
              <div className="desk-line"><span>Bills in 3 days</span><span>{billsSoon.length}</span></div>
            </Link>
            <div className="desk-panel">
              <Link href="/vision" className="sec-head dash-head press" aria-label="Open Vision"><h2 className="sec-title sm">Vision {today.slice(0, 4)}</h2><span className="sec-meta dash-affordance">Open <ChevronRight size={14} aria-hidden /></span></Link>
              {goals.length ? goals.map((goal) => {
                const pct = goal.target_value ? Math.min(100, Math.round((goal.progress_value / goal.target_value) * 100)) : 0;
                return <Link key={goal.id} href={`/vision?item=${goal.id}`} className="mt-2 dash-row press block"><div className="flex justify-between text-sm font-semibold"><span>{goal.title}</span><span>{pct}% <ChevronRight size={14} aria-hidden /></span></div><div className="bar-track mt-1"><div className="bar-fill sage" style={{ width: `${pct}%` }} /></div></Link>;
              }) : <Link href="/vision" className="dash-row press text-sm">Pin a goal to keep it here.</Link>}
            </div>
            <div className="desk-panel coach">
              <Link href="/coach" className="sec-head dash-head press" aria-label="Open coach"><h2 className="sec-title sm">Coach</h2><span className="sec-meta dash-affordance">Pattern, not cause <ChevronRight size={14} aria-hidden /></span></Link>
              <p className="text-sm">{checkin ? `Mood is logged for today.` : "A short check-in is still open."} {next ? `Next up is ${next.title}.` : "The rest of today is open."}</p>
              <Link href="/coach" className="mt-3 inline-flex"><Button>Open coach</Button></Link>
            </div>
            <div className="desk-panel baby">
              <Link href="/misc" className="sec-head dash-head press" aria-label="Open Misc"><h2 className="sec-title sm">Misc</h2><span className="sec-meta dash-affordance">Pinned <ChevronRight size={14} aria-hidden /></span></Link>
              {notes.length ? notes.map((note) => <Link key={note.id} href="/misc" className="dash-row press text-sm">{note.body}</Link>) : <Link href="/misc" className="dash-row press text-sm">Brain dump is clear.</Link>}
            </div>
          </div>
        </div>
        <div className="mt-4 grid gap-4"><HabitTiles onUndo={showUndo} />{visionBanner}</div>
      </div> : null}

      {editing ? (
        <EditPanel title="Today" onDone={() => setEditing(false)}>
          <p className="text-sm text-[var(--ink-muted)]">Drag stickers where you want them. Your dashboard stays in place.</p>
          <StickerTray pageId="today" />
        </EditPanel>
      ) : null}
      {undo ? <div className="lhq-toast" role="status"><span>{undo.label}</span><button type="button" onClick={() => { undo.restore(); setUndo(null); }}>Undo</button></div> : toast ? <div className="lhq-toast" role="status">{toast}</div> : null}
      <DaySheet open={dayOpen} onClose={() => setDayOpen(false)} date={today} schedule={schedule} />
      <Modal title="Connect your calendar" open={calendarOpen} onClose={() => setCalendarOpen(false)}><CalendarConnect /></Modal>
      <Modal title="What can I spend each day?" open={planOpen} onClose={() => setPlanOpen(false)}><SpendSetupForm onDone={() => { setPlanOpen(false); setToast("Your daily amount is ready"); }} /></Modal>
      <Modal title={editingMeal ? "Edit meal" : "Log a meal"} open={mealOpen} onClose={() => setMealOpen(false)}>
        <div className="grid gap-3">
          {editingMeal ? null : <PhotoLog kind="meal" onItem={logPhoto} />}
          <Field label="What you ate"><input className={inputClass} aria-label="What you ate" placeholder="Chick-fil-A meal, McDonald's meal, or salmon and rice" value={mealText} onChange={(event) => setMealText(event.target.value)} /></Field>
          <Field label="Meal type">
            <select className={inputClass} aria-label="Meal type" value={mealType} onChange={(event) => setMealType(event.target.value as MealType)}>
              {MEAL_TYPES.map((type) => <option key={type} value={type}>{type[0].toUpperCase() + type.slice(1)}</option>)}
            </select>
          </Field>
          <Button onClick={saveMeal}>Save</Button>
        </div>
      </Modal>
      <Modal title="Edit water" open={Boolean(editingWater)} onClose={() => setEditingWater(null)}>
        <div className="grid gap-3">
          <Field label="Glasses"><input className={inputClass} aria-label="Glasses" value={waterAmount} onChange={(event) => setWaterAmount(event.target.value)} /></Field>
          <Button onClick={() => {
            const amount = Math.max(0, Math.round(Number(waterAmount) || 0));
            const id = editingWater;
            if (!id) return;
            update((draft) => {
              if (amount === 0) draft.water_logs = draft.water_logs.filter((item) => item.id !== id);
              else {
                const row = draft.water_logs.find((item) => item.id === id);
                if (row) { row.amount = amount; row.updated_at = nowIso(); }
              }
            });
            setEditingWater(null);
            setToast("Water updated");
          }}>Save</Button>
        </div>
      </Modal>
      <Modal title={editingSpend ? "Edit spend" : "Log a spend"} open={spendOpen} onClose={() => setSpendOpen(false)}>
        <div className="grid gap-3">
          {editingSpend ? null : <PhotoLog kind="receipt" onItem={logPhoto} />}
          <Field label="Amount"><input className={inputClass} autoFocus inputMode="decimal" placeholder="0.00" value={spendAmount} onChange={(event) => setSpendAmount(event.target.value)} /></Field>
          <Field label="What it was"><input className={inputClass} value={spendNote} onChange={(event) => setSpendNote(event.target.value)} /></Field>
          {spendProblem ? <p className="text-sm font-semibold text-[var(--danger)]" role="alert">{spendProblem}</p> : null}
          <Button onClick={logSpend}>Save spend</Button>
        </div>
      </Modal>
    </div>
  );
}

function ScrapSticker({ kind }: { kind: "matcha" | "cherry" | "spark" | "glasses" | "bow" | "heart" | "flower" | "star" }) {
  if (kind === "bow") return <svg width="54" height="40" viewBox="0 0 64 46" fill="none" aria-hidden><path d="M32 23C25 13 11 10 8 18C5 25 15 30 28 25L20 39L28 36L32 27L36 36L44 39L36 25C49 30 59 25 56 18C53 10 39 13 32 23Z" stroke="#FFFFFF" strokeWidth="7" strokeLinejoin="round" /><path d="M32 23C25 13 11 10 8 18C5 25 15 30 28 25L20 39L28 36L44 39L36 25C49 30 59 25 56 18C53 10 39 13 32 23Z" fill="#81D8D0" stroke="#1D1A16" strokeWidth="1.8" strokeLinejoin="round" /><circle cx="32" cy="23" r="4.5" fill="#45A8B5" stroke="#1D1A16" strokeWidth="1.8" /></svg>;
  if (kind === "heart") return <svg width="34" height="34" viewBox="0 0 44 44" fill="none" aria-hidden><path d="M22 36C22 36 8 27 8 17C8 12.5 11.5 9 15.8 9C18.5 9 20.8 10.4 22 12.5C23.2 10.4 25.5 9 28.2 9C32.5 9 36 12.5 36 17C36 27 22 36 22 36Z" fill="#F26B7A" stroke="#FFFFFF" strokeWidth="6" strokeLinejoin="round" /><path d="M22 36C22 36 8 27 8 17C8 12.5 11.5 9 15.8 9C18.5 9 20.8 10.4 22 12.5C23.2 10.4 25.5 9 28.2 9C32.5 9 36 12.5 36 17C36 27 22 36 22 36Z" fill="#F26B7A" stroke="#1D1A16" strokeWidth="1.8" strokeLinejoin="round" /></svg>;
  if (kind === "flower") return <svg width="42" height="42" viewBox="0 0 72 72" fill="none" aria-hidden><circle cx="36" cy="16" r="12" fill="#F7B7C8" stroke="#fff" strokeWidth="6" /><circle cx="55" cy="30" r="12" fill="#F7B7C8" stroke="#fff" strokeWidth="6" /><circle cx="48" cy="52" r="12" fill="#F4A9BE" stroke="#fff" strokeWidth="6" /><circle cx="24" cy="52" r="12" fill="#F7B7C8" stroke="#fff" strokeWidth="6" /><circle cx="17" cy="30" r="12" fill="#F4A9BE" stroke="#fff" strokeWidth="6" /><circle cx="36" cy="16" r="12" fill="#F7B7C8" stroke="#1D1A16" strokeWidth="1.8" /><circle cx="55" cy="30" r="12" fill="#F7B7C8" stroke="#1D1A16" strokeWidth="1.8" /><circle cx="48" cy="52" r="12" fill="#F4A9BE" stroke="#1D1A16" strokeWidth="1.8" /><circle cx="24" cy="52" r="12" fill="#F7B7C8" stroke="#1D1A16" strokeWidth="1.8" /><circle cx="17" cy="30" r="12" fill="#F4A9BE" stroke="#1D1A16" strokeWidth="1.8" /><circle cx="36" cy="35" r="9" fill="#FFD56B" stroke="#1D1A16" strokeWidth="1.8" /></svg>;
  if (kind === "star") return <svg width="40" height="40" viewBox="0 0 58 58" fill="none" aria-hidden><path d="M29 5L34.5 16.5L47 13L42.5 25L53 32L41 36.5L42 49L30.5 43L21 51L19.5 38.5L7 37L15.5 27.5L10 16L22.5 18L29 5Z" fill="#FFD56B" stroke="#FFFFFF" strokeWidth="6" strokeLinejoin="round" /><path d="M29 5L34.5 16.5L47 13L42.5 25L53 32L41 36.5L42 49L30.5 43L21 51L19.5 38.5L7 37L15.5 27.5L10 16L22.5 18L29 5Z" fill="#FFD56B" stroke="#1D1A16" strokeWidth="1.8" strokeLinejoin="round" /><text x="29" y="33" textAnchor="middle" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="800" fontSize="11.5" fill="#1D1A16">12d!</text></svg>;
  if (kind === "matcha") return <svg width="40" height="48" viewBox="0 0 52 62" fill="none" aria-hidden><path d="M29 6L26 20" stroke="#F26B7A" strokeWidth="3.2" strokeLinecap="round" /><path d="M13 21H39L35 53H17L13 21Z" fill="#FFFFFF" stroke="#1D1A16" strokeWidth="1.8" strokeLinejoin="round" /><path d="M14.8 31H37.2L34.7 51.5H17.3L14.8 31Z" fill="#7AC79B" /><path d="M11 21C11 15 41 15 41 21H11Z" fill="#D6F2F0" stroke="#1D1A16" strokeWidth="1.8" strokeLinejoin="round" /></svg>;
  if (kind === "cherry") return <svg width="42" height="46" viewBox="0 0 64 70" fill="none" aria-hidden><path d="M34 8c-2 14-10 22-16 30" stroke="#3E7A45" strokeWidth="2.6" fill="none" strokeLinecap="round" /><path d="M34 8c6 12 12 20 14 30" stroke="#3E7A45" strokeWidth="2.6" fill="none" strokeLinecap="round" /><path d="M34 8c8-4 16-2 20 4-8 3-15 1-20-4Z" fill="#7AC79B" stroke="#1D1A16" strokeWidth="1.6" /><circle cx="18" cy="48" r="13" fill="#E24B5A" stroke="#fff" strokeWidth="5" /><circle cx="46" cy="48" r="13" fill="#F26B7A" stroke="#fff" strokeWidth="5" /><circle cx="18" cy="48" r="13" fill="#E24B5A" stroke="#1D1A16" strokeWidth="1.8" /><circle cx="46" cy="48" r="13" fill="#F26B7A" stroke="#1D1A16" strokeWidth="1.8" /></svg>;
  if (kind === "glasses") return <svg width="64" height="30" viewBox="0 0 86 40" fill="none" aria-hidden><rect x="6" y="8" width="30" height="24" rx="10" fill="#1D1A16" stroke="#fff" strokeWidth="5" /><rect x="50" y="8" width="30" height="24" rx="10" fill="#1D1A16" stroke="#fff" strokeWidth="5" /><path d="M36 18c3-4 11-4 14 0" stroke="#1D1A16" strokeWidth="2.4" fill="none" /></svg>;
  return <svg width="32" height="32" viewBox="0 0 46 46" fill="none" aria-hidden><path d="M23 3c2 10 7 15 18 18-11 3-16 8-18 18-2-10-7-15-18-18 11-3 16-8 18-18Z" fill="#81D8D0" stroke="#FFFFFF" strokeWidth="6" strokeLinejoin="round" /><path d="M23 3c2 10 7 15 18 18-11 3-16 8-18 18-2-10-7-15-18-18 11-3 16-8 18-18Z" fill="#81D8D0" stroke="#1D1A16" strokeWidth="1.8" strokeLinejoin="round" /></svg>;
}
