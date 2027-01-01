"use client";

import { Check, ChevronDown, X } from "lucide-react";
import { useState } from "react";
import { useToday } from "@/lib/clock";
import { DAY_ROUTINES, dayRoutine, dayRoutineDraft, draftFrom, hideReset, progressOf, removeRoutine, resetSlots, RESETS, saveDayRoutine, saveRoutine, toggleStep, whenLabel, type DaySlot, type ResetSlot, type RoutineDraft } from "@/lib/routines";
import { useLife } from "@/lib/store";
import type { Routine } from "@/lib/types";
import { Button, Field, Modal, inputClass } from "./ui";

/** One routine: tap the top to open it, tap a step to tick it, Edit to change anything about it. */
export function RoutineCard({ routine, label, onEdit, startOpen }: { routine: Routine; label?: string; onEdit: () => void; startOpen?: boolean }) {
  const { data, update } = useLife();
  const { today } = useToday();
  const progress = progressOf(data, routine, today);
  const [opened, setOpened] = useState<boolean | null>(null);
  const open = opened ?? startOpen ?? (progress.due && !progress.complete);
  return (
    <section className="routine-card" aria-label={routine.title}>
      <button type="button" className="routine-head" aria-expanded={open} onClick={() => setOpened(!open)}>
        <span className="min-w-0">
          {label ? <span className="routine-label">{label}</span> : null}
          <span className="routine-title">{routine.title}</span>
          <span className="routine-when">{whenLabel(routine)} · {progress.complete ? "All done" : `${progress.done} of ${progress.steps.length} done`}</span>
        </span>
        <ChevronDown size={20} aria-hidden className={open ? "rotate-180" : ""} />
      </button>
      {open ? (
        <>
          {progress.steps.map((step) => (
            <button key={step.id} type="button" role="checkbox" aria-checked={step.done} className="routine-step" onClick={() => update((draft) => { toggleStep(draft, routine.id, step.id, today); })}>
              <span className={`check-circle ${step.done ? "done" : ""}`}>{step.done ? <Check size={14} /> : null}</span>
              <span className={step.done ? "line-through text-[var(--ink-muted)]" : ""}>{step.title}</span>
            </button>
          ))}
          {!progress.steps.length ? <p className="py-2 text-sm">No steps yet. Tap Edit to add some.</p> : null}
          <Button variant="soft" className="mt-2" aria-label={`Edit ${routine.title}`} onClick={onEdit}>Edit</Button>
        </>
      ) : null}
    </section>
  );
}

const DAY_CHIPS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function RoutineEditor({ start, slot, daySlot, onClose }: { start: RoutineDraft; slot?: ResetSlot; daySlot?: DaySlot; onClose: () => void }) {
  const { update } = useLife();
  const [form, setForm] = useState<RoutineDraft>({ ...start, steps: start.steps.length ? start.steps : [{ title: "" }] });
  const [problem, setProblem] = useState("");
  const [removing, setRemoving] = useState(false);

  function step(index: number, title: string) {
    setForm({ ...form, steps: form.steps.map((item, at) => (at === index ? { ...item, title } : item)) });
  }

  function save() {
    if (!form.title.trim()) return setProblem("Give it a name first.");
    if (!form.steps.some((item) => item.title.trim())) return setProblem("Add at least one step.");
    update((draft) => {
      if (daySlot) saveDayRoutine(draft, daySlot, form);
      else saveRoutine(draft, form, slot);
    });
    onClose();
  }

  return (
    <Modal title={start.id ? "Make it yours" : "New routine"} open onClose={onClose}>
      <form className="grid gap-4" onSubmit={(event) => { event.preventDefault(); save(); }}>
        <Field label="Name"><input className={inputClass} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></Field>
        <div>
          <p className="mb-2 text-sm font-semibold">Steps</p>
          <div className="grid gap-2">
            {form.steps.map((item, index) => (
              <div key={item.id ?? `new-${index}`} className="flex items-center gap-2">
                <input className={inputClass} aria-label={`Step ${index + 1}`} value={item.title} onChange={(event) => step(index, event.target.value)} />
                <button type="button" className="tap grid place-items-center px-2" aria-label={`Remove step ${index + 1}`} onClick={() => setForm({ ...form, steps: form.steps.filter((_, at) => at !== index) })}><X size={20} aria-hidden /></button>
              </div>
            ))}
          </div>
          <Button variant="soft" className="mt-2" onClick={() => setForm({ ...form, steps: [...form.steps, { title: "" }] })}>+ Add a step</Button>
        </div>
        <Field label="How often">
          <select className={inputClass} value={form.cadence} onChange={(event) => setForm({ ...form, cadence: event.target.value as Routine["cadence"] })}>
            <option value="weekly">Once a week</option><option value="daily">On certain days, or every day</option>
          </select>
        </Field>
        <div role="group" aria-label="Which day">
          <p className="mb-2 text-sm font-semibold">{form.cadence === "weekly" ? "Which day" : "Which days (none means every day)"}</p>
          <div className="day-chips">
            {DAY_CHIPS.map((name, day) => {
              const on = form.weekdays.includes(day);
              return (
                <button key={name} type="button" aria-pressed={on} className={on ? "on" : ""} onClick={() => setForm({ ...form, weekdays: form.cadence === "weekly" ? [day] : on ? form.weekdays.filter((item) => item !== day) : [...form.weekdays, day] })}>{name}</button>
              );
            })}
          </div>
        </div>
        {slot || daySlot ? null : (
          <Field label="It’s for">
            <select className={inputClass} value={form.area} onChange={(event) => setForm({ ...form, area: event.target.value as Routine["area"] })}>
              <option value="home">My home</option><option value="care">My body</option>
            </select>
          </Field>
        )}
        {problem ? <p className="text-sm font-semibold text-[var(--danger)]" role="alert">{problem}</p> : null}
        <Button type="submit">Save</Button>
        {start.id ? (removing ? (
          <div className="flex items-center gap-2">
            <Button variant="danger" onClick={() => {
              update((draft) => {
                removeRoutine(draft, start.id!);
                if (slot) hideReset(draft, slot);
              });
              onClose();
            }}>Yes, remove it</Button>
            <Button variant="soft" onClick={() => setRemoving(false)}>Keep it</Button>
          </div>
        ) : <Button variant="ghost" onClick={() => setRemoving(true)}>Remove this routine</Button>) : null}
      </form>
    </Modal>
  );
}

/** The routine that starts or ends the day, or a one-tap way to begin one. Nothing shows on days it does not run. */
export function DayRoutineCard({ slot }: { slot: DaySlot }) {
  const { data, update } = useLife();
  const { today } = useToday();
  const [editing, setEditing] = useState<RoutineDraft | null>(null);
  const routine = dayRoutine(data, slot);
  const start = DAY_ROUTINES[slot];
  const editor = editing ? <RoutineEditor start={editing} daySlot={slot} onClose={() => setEditing(null)} /> : null;
  if (routine) return progressOf(data, routine, today).due ? <><RoutineCard routine={routine} onEdit={() => setEditing(draftFrom({ data, routine }))} />{editor}</> : editor;
  return (
    <section className="routine-card" aria-label={start.title}>
      <h2 className="routine-title">{start.title}</h2>
      <p className="mt-1 text-sm">{start.steps.join(", ")}. You can change any of it.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button aria-label={`Start ${start.title}`} onClick={() => update((draft) => saveDayRoutine(draft, slot, dayRoutineDraft(slot)))}>Use this</Button>
        <Button variant="soft" aria-label={`Make my own ${start.title}`} onClick={() => setEditing(dayRoutineDraft(slot))}>Make my own</Button>
      </div>
      {editor}
    </section>
  );
}

function starter(slot: ResetSlot): RoutineDraft {
  return { title: RESETS[slot].title, area: slot, cadence: "weekly", weekdays: [0], steps: RESETS[slot].steps.map((title) => ({ title })) };
}

/** The body reset and the house reset, side by side on Wellness. */
export function ResetCards() {
  const { data, update } = useLife();
  const [editing, setEditing] = useState<{ start: RoutineDraft; slot: ResetSlot } | null>(null);
  const slots = resetSlots(data);
  const hidden = slots.filter((item) => item.hidden);
  return (
    <section aria-labelledby="resets-title">
      <h2 id="resets-title" className="sec-title sm mb-2">Your resets</h2>
      <div className="grid gap-3 md:grid-cols-2 md:items-start">
        {slots.map(({ slot, routine }) => routine ? (
          <RoutineCard key={slot} routine={routine} label={RESETS[slot].label} onEdit={() => setEditing({ slot, start: draftFrom({ data, routine }) })} />
        ) : hidden.some((item) => item.slot === slot) ? null : (
          <section key={slot} className="routine-card" aria-label={RESETS[slot].title}>
            <span className="routine-label">{RESETS[slot].label}</span>
            <span className="routine-title">{RESETS[slot].title}</span>
            <p className="mt-1 text-sm">{RESETS[slot].steps.join(", ")}. You can change any of it.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button aria-label={`Start ${RESETS[slot].title}`} onClick={() => update((draft) => { saveRoutine(draft, starter(slot), slot); })}>Use this</Button>
              <Button variant="soft" aria-label={`Make my own instead of ${RESETS[slot].title}`} onClick={() => setEditing({ slot, start: starter(slot) })}>Make my own</Button>
              <Button variant="ghost" aria-label={`No thanks to ${RESETS[slot].title}`} onClick={() => update((draft) => hideReset(draft, slot))}>No thanks</Button>
            </div>
          </section>
        ))}
      </div>
      {hidden.map(({ slot }) => (
        <button key={slot} type="button" className="tap text-sm font-semibold text-[var(--brand)]" onClick={() => setEditing({ slot, start: starter(slot) })}>+ Add a reset {RESETS[slot].label.toLowerCase()}</button>
      ))}
      {editing ? <RoutineEditor key={editing.slot} start={editing.start} slot={editing.slot} onClose={() => setEditing(null)} /> : null}
    </section>
  );
}
