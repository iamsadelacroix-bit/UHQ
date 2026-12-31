"use client";

import { useState } from "react";
import { useClock } from "@/lib/clock";
import { formatShort, todayISO } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { applySpendSetup, previewSpend, setupProblem, type SpendSetup } from "@/lib/spend-setup";
import { useLife } from "@/lib/store";
import { Button, Field, inputClass } from "./ui";

const BLANK = { name: "", amount: "", day: "" };

/** Payday, balance and monthly bills in, a daily amount out. The amount updates while the person types. */
export function SpendSetupForm({ onDone }: { onDone?: () => void }) {
  const { data, update } = useLife();
  const { now, zone } = useClock();
  const today = todayISO(now, zone);
  const hasChecking = data.accounts.some((account) => account.type === "checking");
  const [cadence, setCadence] = useState<SpendSetup["cadence"]>("biweekly");
  const [payday, setPayday] = useState("");
  const [balance, setBalance] = useState("");
  const [bills, setBills] = useState([BLANK]);
  const [problem, setProblem] = useState("");
  const input: SpendSetup = { cadence, payday, bills, ...(hasChecking ? {} : { balance }) };
  const result = previewSpend(data, input, today);

  const change = (index: number, patch: Partial<typeof BLANK>) => { setProblem(""); setBills(bills.map((bill, at) => at === index ? { ...bill, ...patch } : bill)); };

  return (
    <form className="grid gap-3" noValidate onSubmit={(event) => {
      event.preventDefault();
      const missing = setupProblem(input);
      if (missing) return setProblem(missing);
      update((draft) => applySpendSetup(draft, input, today));
      onDone?.();
    }}>
      <Field label="How often are you paid?">
        <select className={inputClass} value={cadence} onChange={(event) => setCadence(event.target.value as SpendSetup["cadence"])}>
          <option value="weekly">Weekly</option>
          <option value="biweekly">Every two weeks</option>
          <option value="semimonthly">Twice a month (15th and last day)</option>
          <option value="monthly">Monthly</option>
        </select>
      </Field>
      {cadence === "semimonthly" ? null : <Field label="Next payday"><input className={inputClass} type="date" min={today} value={payday} onChange={(event) => { setProblem(""); setPayday(event.target.value); }} /></Field>}
      {hasChecking ? null : <Field label="In checking right now"><input className={inputClass} inputMode="decimal" placeholder="850" value={balance} onChange={(event) => { setProblem(""); setBalance(event.target.value); }} /></Field>}
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium text-[var(--muted)]">{data.bills.length ? "Any other monthly bills?" : "Bills you pay every month"}</legend>
        {bills.map((bill, index) => (
          <div key={index} className="spend-bill">
            <input className={inputClass} aria-label={`Bill ${index + 1} name`} placeholder="Rent" value={bill.name} onChange={(event) => change(index, { name: event.target.value })} />
            <input className={inputClass} aria-label={`Bill ${index + 1} amount`} inputMode="decimal" placeholder="$" value={bill.amount} onChange={(event) => change(index, { amount: event.target.value })} />
            <input className={inputClass} aria-label={`Bill ${index + 1} day of the month`} inputMode="numeric" maxLength={2} placeholder="Day" value={bill.day} onChange={(event) => change(index, { day: event.target.value })} />
          </div>
        ))}
        <button type="button" className="tap justify-self-start text-sm font-semibold text-[var(--brand)]" onClick={() => setBills([...bills, BLANK])}>+ Another bill</button>
      </fieldset>
      <div className="spend-result" role="status">
        {result?.amount != null ? (
          <>
            <p className="text-sm font-semibold">{result.overBy ? "Bills are more than what you have by" : "You can spend each day"}</p>
            <p className="amt num">{formatMoney(result.overBy || result.amount)}</p>
            <p className="text-sm">After {formatMoney(result.bills)} in bills, until payday {formatShort(result.payday!)}</p>
          </>
        ) : <p className="text-sm font-semibold">{hasChecking ? "Fill in your payday" : "Fill in your payday and balance"} to see your daily amount.</p>}
      </div>
      {problem ? <p className="text-sm font-semibold text-[var(--danger)]" role="alert">{problem}</p> : null}
      <Button type="submit">Save my plan</Button>
    </form>
  );
}
