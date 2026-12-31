"use client";

import { useState } from "react";
import { useToday } from "@/lib/clock";
import { formatShort } from "@/lib/dates";
import { formatMoney, keepBack, nextPayday, parseAmount, paydayDays, safeToSpend, savePayday } from "@/lib/money";
import { useLife } from "@/lib/store";
import type { Settings } from "@/lib/types";
import { Button, Field, Modal, inputClass } from "./ui";

type Cadence = NonNullable<Settings["payday_cadence"]>;
export interface PaydayValue { cadence: Cadence | ""; payday: string; days: [number, number] }

const HOW_OFTEN: Record<Cadence, string> = { weekly: "Every week", biweekly: "Every two weeks", semimonthly: "Twice a month", monthly: "Once a month" };

function DayPicker({ label, value, onChange }: { label: string; value: number; onChange: (day: number) => void }) {
  return (
    <Field label={label}>
      <select className={inputClass} value={value} onChange={(event) => onChange(Number(event.target.value))}>
        {Array.from({ length: 30 }, (_, index) => index + 1).map((day) => <option key={day} value={day}>{day}</option>)}
        <option value={31}>Last day</option>
      </select>
    </Field>
  );
}

/** How often, and which days. Shared by the first setup and by changing it later. */
export function PaydayFields({ value, onChange, optional = false }: { value: PaydayValue; onChange: (value: PaydayValue) => void; optional?: boolean }) {
  const { today } = useToday();
  return (
    <>
      <Field label="How often are you paid?">
        <select className={inputClass} value={value.cadence} onChange={(event) => onChange({ ...value, cadence: event.target.value as PaydayValue["cadence"] })}>
          {optional ? <option value="">No set payday</option> : null}
          {(Object.keys(HOW_OFTEN) as Cadence[]).map((id) => <option key={id} value={id}>{HOW_OFTEN[id]}</option>)}
        </select>
      </Field>
      {value.cadence === "semimonthly" ? (
        <div className="grid grid-cols-2 gap-2">
          <DayPicker label="First payday" value={value.days[0]} onChange={(day) => onChange({ ...value, days: [day, value.days[1]] })} />
          <DayPicker label="Second payday" value={value.days[1]} onChange={(day) => onChange({ ...value, days: [value.days[0], day] })} />
        </div>
      ) : value.cadence ? <Field label="Next payday"><input className={inputClass} type="date" min={today} value={value.payday} onChange={(event) => onChange({ ...value, payday: event.target.value })} /></Field> : null}
    </>
  );
}

/** Payday and what to keep back, in plain sight, with one button to change them. */
export function PaydayPlan() {
  const { data } = useLife();
  const { today } = useToday();
  const [open, setOpen] = useState(false);
  const { settings } = data;
  const payday = nextPayday(settings, today);
  const hide = settings.hide_amounts;
  return (
    <section className="stat-card" aria-label="Payday plan">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-heading text-xl">Your payday</h2>
        <Button variant="soft" onClick={() => setOpen(true)}>Change</Button>
      </div>
      <dl className="plan-facts">
        <div><dt>Next payday</dt><dd>{payday ? formatShort(payday) : "Not set"}</dd></div>
        <div><dt>How often</dt><dd>{settings.payday_cadence ? HOW_OFTEN[settings.payday_cadence] : "Not set"}</dd></div>
        <div><dt>Always keep in checking</dt><dd>{keepBack(settings) ? formatMoney(keepBack(settings), hide) : "Nothing"}</dd></div>
        <div><dt>Save before payday</dt><dd>{settings.planned_savings ? formatMoney(settings.planned_savings, hide) : "Nothing"}</dd></div>
      </dl>
      {open ? <PlanSheet onClose={() => setOpen(false)} /> : null}
    </section>
  );
}

const amountOf = (text: string) => text.trim() ? parseAmount(text) : 0;

function PlanSheet({ onClose }: { onClose: () => void }) {
  const { data, update } = useLife();
  const { today } = useToday();
  const { settings } = data;
  const [when, setWhen] = useState<PaydayValue>({
    cadence: settings.payday_cadence ?? "",
    payday: settings.payday_cadence && settings.payday_cadence !== "semimonthly" ? nextPayday(settings, today) ?? "" : "",
    days: paydayDays(settings),
  });
  const [keep, setKeep] = useState(keepBack(settings) ? String(keepBack(settings)) : "");
  const [saving, setSaving] = useState(settings.planned_savings ? String(settings.planned_savings) : "");
  const [problem, setProblem] = useState("");

  function apply(draft: typeof data) {
    savePayday(draft, { cadence: when.cadence || null, payday: when.payday, days: when.days });
    draft.settings.buffer = amountOf(keep) ?? 0;
    draft.settings.prefs.keepBackSet = true;
    draft.settings.planned_savings = amountOf(saving) ?? 0;
  }
  const missing = when.cadence && when.cadence !== "semimonthly" && !when.payday ? "Pick your next payday."
    : when.cadence === "semimonthly" && when.days[0] === when.days[1] ? "Pick two different days."
    : amountOf(keep) === null || amountOf(saving) === null ? "Use numbers for the amounts, like 25." : "";
  let result = null;
  if (!missing && when.cadence) {
    const copy = structuredClone(data);
    apply(copy);
    result = safeToSpend(copy, today);
  }

  return (
    <Modal title="Your payday" open onClose={onClose}>
      <form className="grid gap-3" noValidate onSubmit={(event) => {
        event.preventDefault();
        if (missing) return setProblem(missing);
        update(apply);
        onClose();
      }}>
        <PaydayFields value={when} optional onChange={(next) => { setProblem(""); setWhen(next); }} />
        <Field label="Always keep in checking (optional)"><input className={inputClass} inputMode="decimal" placeholder="0" value={keep} onChange={(event) => { setProblem(""); setKeep(event.target.value); }} /></Field>
        <Field label="Save before payday (optional)"><input className={inputClass} inputMode="decimal" placeholder="0" value={saving} onChange={(event) => { setProblem(""); setSaving(event.target.value); }} /></Field>
        {result?.amount != null ? <p className="spend-result text-sm font-semibold" role="status">{result.overBy ? `Over plan by ${formatMoney(result.overBy)}` : `${formatMoney(result.amount)} a day`} until {formatShort(result.payday!)}</p> : null}
        {problem ? <p className="text-sm font-semibold text-[var(--danger)]" role="alert">{problem}</p> : null}
        <Button type="submit">Save</Button>
      </form>
    </Modal>
  );
}
