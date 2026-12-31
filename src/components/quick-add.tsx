"use client";

import Link from "next/link";
import { useState } from "react";
import { useClock } from "@/lib/clock";
import { addDays, formatShort, nowTime, todayISO } from "@/lib/dates";
import { nowIso, uid } from "@/lib/ids";
import { mealTypeForClock } from "@/lib/meals";
import { parseAmount } from "@/lib/money";
import { useLife } from "@/lib/store";
import type { LifeData, MealType, Task } from "@/lib/types";
import { SmartAdd } from "./smart-add";
import { Button, Field, Modal, inputClass } from "./ui";

const KINDS = [
  { id: "task", label: "Task" },
  { id: "expense", label: "Spending" },
  { id: "appointment", label: "Appointment" },
  { id: "dump", label: "Note" },
  { id: "event", label: "Event" },
  { id: "meal", label: "Meal" },
  { id: "water", label: "Water" },
  { id: "smart", label: "✨ Say it" },
] as const;
type Kind = (typeof KINDS)[number]["id"];

/** Opens on what people usually add from the screen they are on. */
export function kindForPath(path: string): Kind {
  if (path.startsWith("/money")) return "expense";
  if (path.startsWith("/appointments") || path.startsWith("/beauty")) return "appointment";
  if (path.startsWith("/misc")) return "dump";
  if (path.startsWith("/wellness")) return "meal";
  return "task";
}

export function QuickAdd({ open, date, path, onClose, onSaved }: { open: boolean; date?: string | null; path: string; onClose: () => void; onSaved: (message: string) => void }) {
  return open ? <QuickAddForm date={date} path={path} onClose={onClose} onSaved={onSaved} /> : null;
}

function QuickAddForm({ date, path, onClose, onSaved }: { date?: string | null; path: string; onClose: () => void; onSaved: (message: string) => void }) {
  const { data, update, mode } = useLife();
  const { now, zone } = useClock();
  const today = todayISO(now, zone);
  const clock = nowTime(now, zone);
  const [kind, setKind] = useState<Kind>(kindForPath(path));
  const [title, setTitle] = useState("");
  const [day, setDay] = useState(date || today);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [repeat, setRepeat] = useState<Task["repeat_rule"]>("none");
  const [place, setPlace] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Other");
  const [mealType, setMealType] = useState<MealType>(mealTypeForClock(clock));
  const [glasses, setGlasses] = useState(1);
  const [problem, setProblem] = useState("");

  function add(change: (draft: LifeData) => void, message: string) {
    update(change);
    onSaved(message);
    onClose();
  }

  function dayName() {
    if (day === today) return "today";
    return day === addDays(today, 1) ? "tomorrow" : formatShort(day);
  }

  function save() {
    const name = title.trim();
    const stamp = nowIso();
    if (kind === "water") {
      return add((draft) => draft.water_logs.unshift({ id: uid(), date: today, time: clock, amount: glasses, updated_at: stamp }), `${glasses} ${glasses === 1 ? "glass" : "glasses"} of water added`);
    }
    if (kind === "expense") {
      const spent = parseAmount(amount);
      if (!spent) return setProblem("Type the amount you spent, like 12.50.");
      return add((draft) => draft.transactions.unshift({ id: uid(), account_id: draft.accounts[0]?.id ?? null, date: day, description: name || category, amount: -spent, category, pending: false, source: "manual", import_hash: uid(), plaid_transaction_id: null, updated_at: stamp }), "Spending added");
    }
    if (!name) return setProblem(kind === "dump" ? "Write your note first." : "Give it a name first.");
    if (!day) return setProblem("Pick a day.");
    if (kind === "dump") return add((draft) => draft.brain_dump.unshift({ id: uid(), body: name, done: false, created_at: stamp, updated_at: stamp }), "Note saved in Misc");
    if (kind === "meal") return add((draft) => draft.meals.unshift({ id: uid(), date: today, time: clock, type: mealType, description: name, favorite_id: null, updated_at: stamp }), "Meal added");
    if (kind === "task") {
      return add((draft) => draft.tasks.unshift({ id: uid(), title: name, notes: "", date: day, start: start || null, end: null, priority_rank: null, done: false, hub_tag: "personal", repeat_rule: repeat, due_date: day, completed_at: null, updated_at: stamp }), `Task added for ${dayName()}`);
    }
    if (kind === "event") {
      return add((draft) => draft.calendar_events.unshift({ id: uid(), title: name, date: day, start: start || null, end: end || null, source: "manual", external_id: null, location: place.trim(), updated_at: stamp }), `Event added for ${dayName()}`);
    }
    add((draft) => draft.appointments.unshift({ id: uid(), title: name, kind: draft.settings.prefs.appointmentTypes[0] ?? "Personal", date: day, start: start || null, end: end || null, provider: "", place: place.trim(), address: "", phone: "", notes: "", reminder_min: 30, updated_at: stamp }), `Appointment added for ${dayName()}`);
  }

  const dated = kind === "task" || kind === "event" || kind === "appointment";

  return (
    <Modal title="Quick add" open onClose={onClose}>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="What to add">
        {KINDS.filter((item) => item.id !== "smart" || mode === "production").map((item) => (
          <button key={item.id} type="button" aria-pressed={kind === item.id} className={`tap rounded-full px-4 text-sm font-semibold ${kind === item.id ? "chip-on" : "border border-[var(--line)]"}`} onClick={() => { setKind(item.id); setProblem(""); }}>{item.label}</button>
        ))}
      </div>
      {kind === "smart" ? <SmartAdd onDone={onClose} /> : (
        <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); save(); }}>
          {kind === "expense" ? <Field label="How much"><input key="amount" className={inputClass} autoFocus inputMode="decimal" placeholder="0.00" value={amount} onChange={(event) => setAmount(event.target.value)} /></Field> : null}
          {kind === "dump" ? <Field label="Your note"><textarea key="note" className={inputClass} autoFocus rows={3} value={title} onChange={(event) => setTitle(event.target.value)} /></Field> : null}
          {kind !== "dump" && kind !== "water" ? (
            <Field label={kind === "expense" ? "What for" : kind === "meal" ? "What you ate" : kind === "task" ? "What needs doing" : "What is it"}>
              <input key={kind} className={inputClass} autoFocus={kind !== "expense"} value={title} onChange={(event) => setTitle(event.target.value)} />
            </Field>
          ) : null}
          {kind === "expense" ? (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Category">
                <select className={inputClass} value={category} onChange={(event) => setCategory(event.target.value)}>
                  {[...new Set([...data.categories, "Other"])].map((item) => <option key={item}>{item}</option>)}
                </select>
              </Field>
              <Field label="Day"><input className={inputClass} type="date" value={day} onChange={(event) => setDay(event.target.value)} /></Field>
            </div>
          ) : null}
          {kind === "meal" ? (
            <Field label="Meal">
              <select className={inputClass} value={mealType} onChange={(event) => setMealType(event.target.value as MealType)}>
                <option value="breakfast">Breakfast</option><option value="lunch">Lunch</option><option value="dinner">Dinner</option><option value="snack">Snack</option>
              </select>
            </Field>
          ) : null}
          {kind === "water" ? (
            <div className="flex items-center justify-center gap-5 py-2">
              <button type="button" className="step-btn" aria-label="One less" disabled={glasses <= 1} onClick={() => setGlasses(glasses - 1)}>−</button>
              <span className="font-heading text-3xl" aria-live="polite">{glasses} {glasses === 1 ? "glass" : "glasses"}</span>
              <button type="button" className="step-btn" aria-label="One more" disabled={glasses >= 20} onClick={() => setGlasses(glasses + 1)}>+</button>
            </div>
          ) : null}
          {dated ? (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Day"><input className={inputClass} type="date" value={day} onChange={(event) => setDay(event.target.value)} /></Field>
              <Field label={kind === "task" ? "Time (optional)" : "Starts"}><input className={inputClass} type="time" value={start} onChange={(event) => setStart(event.target.value)} /></Field>
              {kind === "task" ? (
                <Field label="Repeat">
                  <select className={inputClass} value={repeat} onChange={(event) => setRepeat(event.target.value as Task["repeat_rule"])}>
                    <option value="none">Does not repeat</option><option value="daily">Every day</option><option value="weekly">Every week</option><option value="monthly">Every month</option>
                  </select>
                </Field>
              ) : (
                <>
                  <Field label="Ends"><input className={inputClass} type="time" value={end} onChange={(event) => setEnd(event.target.value)} /></Field>
                  <Field label="Where (optional)"><input className={inputClass} value={place} onChange={(event) => setPlace(event.target.value)} /></Field>
                </>
              )}
            </div>
          ) : null}
          {problem ? <p className="text-sm font-semibold text-[var(--danger)]" role="alert">{problem}</p> : null}
          <Button type="submit">Save</Button>
        </form>
      )}
      <p className="mt-3 text-sm"><Link className="tap inline-flex items-center font-semibold text-[var(--brand)]" href="/wellness" onClick={onClose}>Do a check-in instead</Link></p>
    </Modal>
  );
}
