"use client";

import { useState } from "react";
import { apiSend } from "@/lib/api-client";
import type { CaptureItem } from "@/lib/capture";
import { formatShort, formatTime } from "@/lib/dates";
import { nowIso, uid } from "@/lib/ids";
import { useLife } from "@/lib/store";
import { Button, Field, inputClass } from "./ui";

const LABELS = { task: "Task", appointment: "Appointment", expense: "Expense", meal: "Meal", water: "Water", note: "Brain dump" } as const;

export function SmartAdd({ onDone }: { onDone: () => void }) {
  const { data, update, mode } = useLife();
  const [text, setText] = useState("");
  const [items, setItems] = useState<CaptureItem[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const allowed = data.settings.prefs.coach.captureConsent;

  if (mode !== "production") return <p className="text-sm text-[var(--muted)]">Smart add works when you are signed in. Pick another button above.</p>;

  if (!allowed) {
    return (
      <div className="grid gap-3">
        <p className="text-sm text-[var(--muted)]">Smart add turns a sentence into tasks, appointments and spending. What you type here is sent to Anthropic, the company that makes the Claude AI. Nothing is saved until you confirm it. <a className="text-[var(--brand)]" href="/privacy">Privacy Policy</a></p>
        <Button onClick={() => update((draft) => { draft.settings.prefs.coach.captureConsent = true; })}>I agree</Button>
      </div>
    );
  }

  async function read() {
    if (!text.trim() || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await apiSend("/api/capture", "POST", { text });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) return setMessage(payload.error ?? "Smart add could not read that.");
      setItems(payload.items ?? []);
      if (!payload.items?.length) setMessage("Nothing to add from that. Try saying it another way.");
    } catch {
      setMessage("You appear to be offline.");
    } finally {
      setBusy(false);
    }
  }

  function save() {
    update((draft) => {
      const stamp = nowIso();
      for (const item of items) {
        const { title, date, time, amount } = item;
        if (item.kind === "task") {
          draft.tasks.unshift({ id: uid(), title, notes: "", date, start: time, end: null, priority_rank: null, done: false, hub_tag: "personal", repeat_rule: "none", due_date: date, completed_at: null, updated_at: stamp });
        } else if (item.kind === "appointment") {
          draft.appointments.unshift({ id: uid(), title, kind: draft.settings.prefs.appointmentTypes[0] ?? "Personal", date, start: time, end: null, provider: "", place: "", address: "", phone: "", notes: "", reminder_min: 30, updated_at: stamp });
        } else if (item.kind === "expense") {
          draft.transactions.unshift({ id: uid(), account_id: draft.accounts[0]?.id ?? null, date, description: title, amount: -(amount ?? 0), category: "Other", pending: false, source: "manual", import_hash: uid(), plaid_transaction_id: null, updated_at: stamp });
        } else if (item.kind === "meal") {
          draft.meals.unshift({ id: uid(), date, time: time ?? "12:00", type: "snack", description: title, favorite_id: null, updated_at: stamp });
        } else if (item.kind === "water") {
          draft.water_logs.unshift({ id: uid(), date, time: time ?? "12:00", amount: Math.min(20, Math.round(amount ?? 1)), updated_at: stamp });
        } else {
          draft.brain_dump.unshift({ id: uid(), body: title, done: false, created_at: stamp, updated_at: stamp });
        }
      }
    });
    setItems([]);
    setText("");
    onDone();
  }

  if (items.length) {
    return (
      <div className="grid gap-2">
        {items.map((item, index) => (
          <div key={index} className="flex items-start justify-between gap-2 rounded-2xl border border-[var(--line)] p-3 text-sm">
            <span>
              <strong>{item.title}</strong>
              <span className="block text-[var(--muted)]">{LABELS[item.kind]} · {formatShort(item.date)}{item.time ? ` · ${formatTime(item.time)}` : ""}{item.kind === "expense" ? ` · $${item.amount?.toFixed(2)}` : ""}</span>
            </span>
            <button className="text-[var(--brand)]" onClick={() => setItems(items.filter((_, at) => at !== index))}>Remove</button>
          </div>
        ))}
        <Button onClick={save}>Add {items.length === 1 ? "it" : `all ${items.length}`}</Button>
        <Button variant="ghost" onClick={() => setItems([])}>Edit my words</Button>
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      <Field label="Tell Life HQ (tap your keyboard mic to talk)">
        <textarea className={inputClass} rows={4} maxLength={1000} placeholder="Nails Friday at 2, spent $14 on lunch, call the bank tomorrow" value={text} onChange={(event) => setText(event.target.value)} />
      </Field>
      <Button disabled={busy || !text.trim()} onClick={() => void read()}>{busy ? "Reading…" : "Sort it for me"}</Button>
      {message ? <p className="text-sm" role="status">{message}</p> : null}
    </div>
  );
}
