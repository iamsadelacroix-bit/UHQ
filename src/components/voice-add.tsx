"use client";

import { Mic, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { apiFetch, apiSend } from "@/lib/api-client";
import { applyCapture, CAPTURE_KINDS, type CaptureItem, type CaptureKind } from "@/lib/capture";
import { useClock } from "@/lib/clock";
import { coachSafetyReply } from "@/lib/coach-safety";
import { formatShort, formatTime, nowTime, todayISO } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { parseNote } from "@/lib/parse-note";
import { useSpeech } from "@/lib/speech";
import { useLife } from "@/lib/store";
import { Button, Field, Modal, inputClass } from "./ui";

const PLACES: Record<CaptureKind, { label: string; goes: string }> = {
  task: { label: "Task", goes: "Planner" },
  appointment: { label: "Appointment", goes: "Appointments" },
  expense: { label: "Spending", goes: "Money" },
  meal: { label: "Meal", goes: "Wellness" },
  water: { label: "Water", goes: "Wellness" },
  note: { label: "Note", goes: "Brain Dump" },
};

export function VoiceSheet({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: (message: string) => void }) {
  return open ? <Modal title="Just say it" open onClose={onClose}><VoiceAdd onDone={onClose} onSaved={onSaved} /></Modal> : null;
}

export function VoiceAdd({ onDone, onSaved }: { onDone: () => void; onSaved: (message: string) => void }) {
  const { data, update, mode } = useLife();
  const { now, zone } = useClock();
  const today = todayISO(now, zone);
  const clock = nowTime(now, zone);
  const [text, setText] = useState("");
  const [items, setItems] = useState<CaptureItem[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [ai, setAi] = useState(false);
  const consent = data.settings.prefs.coach.captureConsent;
  const alive = useRef(true);
  const { listening, problem, start, stop } = useSpeech(setText, (heard) => void sort(heard));

  useEffect(() => {
    alive.current = true;
    start();
    return () => { alive.current = false; };
  }, [start]);

  useEffect(() => {
    if (mode !== "production") return;
    void apiFetch("/api/capture").then(async (response) => {
      if (response.ok) setAi(Boolean((await response.json()).ai));
    }).catch(() => undefined);
  }, [mode]);

  async function sort(words: string) {
    const note = words.trim();
    if (!note || busy) return;
    const safety = coachSafetyReply(note);
    if (safety) return setMessage(safety);
    setMessage("");
    let found: CaptureItem[] = [];
    if (ai && consent) {
      setBusy(true);
      try {
        const response = await apiSend("/api/capture", "POST", { text: note });
        if (response.ok) found = (await response.json()).items ?? [];
      } catch {
        // No signal, or the AI is resting: the phone sorts it instead.
      }
      if (!alive.current) return;
      setBusy(false);
    }
    if (!found.length) found = parseNote(note, today, clock, data.categories);
    setItems(found);
    if (!found.length) setMessage("Nothing to add from that. Try saying it another way.");
  }

  function save() {
    if (items.some((item) => !item.title.trim() || !item.date)) return setMessage("Each one needs a name and a day.");
    if (items.some((item) => item.kind === "expense" && !item.amount)) return setMessage("Type how much you spent.");
    update((draft) => applyCapture(draft, items, clock));
    const places = [...new Set(items.map((item) => PLACES[item.kind].goes))];
    onSaved(`Added to ${places.join(", ")}`);
    onDone();
  }

  if (items.length) {
    const change = (index: number, patch: Partial<CaptureItem>) => setItems(items.map((item, at) => at === index ? { ...item, ...patch } : item));
    return (
      <div className="grid gap-3">
        <p className="text-sm text-[var(--muted)]">Here’s where it will all go. Nothing is saved until you tap Add.</p>
        {items.map((item, index) => <CaptureRow key={index} item={item} categories={data.categories} onChange={(patch) => change(index, patch)} onRemove={() => setItems(items.filter((_, at) => at !== index))} />)}
        {message ? <p className="text-sm font-semibold text-[var(--danger)]" role="alert">{message}</p> : null}
        <Button onClick={save}>{items.length === 1 ? "Add it" : `Add all ${items.length}`}</Button>
        <Button variant="ghost" onClick={() => { setItems([]); setMessage(""); }}>Edit my words</Button>
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      <button type="button" className={`voice-btn press ${listening ? "on" : ""}`} aria-label={listening ? "Done talking" : "Start talking"} onClick={listening ? stop : start}>
        {listening ? <Square size={26} aria-hidden /> : <Mic size={32} aria-hidden />}
      </button>
      <p className="text-center text-sm font-semibold" role="status">{busy ? "Sorting…" : listening ? "Listening… tap when you’re done" : problem || message || "Tap the microphone and talk"}</p>
      <Field label="Or type it">
        <textarea className={inputClass} rows={4} maxLength={1000} readOnly={listening} placeholder="Remind me to call Sarah tomorrow at 2, I had a salad for lunch, and I spent $18 at Trader Joe’s" value={text} onChange={(event) => setText(event.target.value)} />
      </Field>
      {listening ? null : <Button disabled={busy || !text.trim()} onClick={() => void sort(text)}>Sort it for me</Button>}
      {ai && !consent ? (
        <div className="rounded-2xl border border-[var(--line)] p-3">
          <p className="text-sm text-[var(--muted)]">Want smarter sorting? Your words would go to Anthropic, the company that makes the Claude AI. <a className="text-[var(--brand)]" href="/privacy">Privacy Policy</a></p>
          <Button variant="soft" className="mt-2" onClick={() => update((draft) => { draft.settings.prefs.coach.captureConsent = true; })}>I agree, use AI</Button>
        </div>
      ) : null}
    </div>
  );
}

function CaptureRow({ item, categories, onChange, onRemove }: { item: CaptureItem; categories: string[]; onChange: (patch: Partial<CaptureItem>) => void; onRemove: () => void }) {
  const [open, setOpen] = useState(item.kind === "expense" && !item.amount);
  const [amount, setAmount] = useState(item.amount == null ? "" : String(item.amount));
  const place = PLACES[item.kind];
  const facts = [place.label, item.meal, formatShort(item.date), item.time ? formatTime(item.time) : "", item.kind === "expense" && item.amount ? formatMoney(item.amount) : "", item.kind === "water" ? `${item.amount ?? 1} ${(item.amount ?? 1) === 1 ? "glass" : "glasses"}` : ""].filter(Boolean);
  return (
    <div className="rounded-2xl border border-[var(--line)] p-3" role="group" aria-label={item.title}>
      <p className="text-sm font-bold text-[var(--brand)]">{place.goes}</p>
      <p className="font-semibold">{item.title}</p>
      <p className="text-sm text-[var(--muted)]">{facts.join(" · ")}</p>
      {open ? (
        <div className="mt-2 grid gap-2">
          <Field label="Name"><input className={inputClass} value={item.title} onChange={(event) => onChange({ title: event.target.value })} /></Field>
          <Field label="Kind">
            <select className={inputClass} value={item.kind} onChange={(event) => onChange({ kind: event.target.value as CaptureKind })}>
              {CAPTURE_KINDS.map((kind) => <option key={kind} value={kind}>{PLACES[kind].label}</option>)}
            </select>
          </Field>
          {item.kind === "expense" || item.kind === "water" ? <Field label={item.kind === "water" ? "Glasses" : "How much"}><input className={inputClass} inputMode="decimal" value={amount} onChange={(event) => { setAmount(event.target.value); const value = Number(event.target.value.replace(/[$,\s]/g, "")); onChange({ amount: Number.isFinite(value) && value > 0 ? value : null }); }} /></Field> : null}
          {item.kind === "expense" ? <Field label="Category"><select className={inputClass} value={item.category ?? "Other"} onChange={(event) => onChange({ category: event.target.value })}>{[...new Set([...categories, "Other"])].map((name) => <option key={name}>{name}</option>)}</select></Field> : null}
          {item.kind === "note" ? null : (
            <div className="grid grid-cols-2 gap-2">
              <Field label="Day"><input className={inputClass} type="date" value={item.date} onChange={(event) => onChange({ date: event.target.value })} /></Field>
              {item.kind === "expense" ? null : <Field label="Time (optional)"><input className={inputClass} type="time" value={item.time ?? ""} onChange={(event) => onChange({ time: event.target.value || null })} /></Field>}
            </div>
          )}
        </div>
      ) : null}
      <div className="mt-1 flex gap-4">
        <button type="button" className="tap text-sm font-semibold text-[var(--brand)]" onClick={() => setOpen(!open)}>{open ? "Done" : "Change"}</button>
        <button type="button" className="tap text-sm font-semibold text-[var(--brand)]" aria-label={`Remove ${item.title}`} onClick={onRemove}>Remove</button>
      </div>
    </div>
  );
}
