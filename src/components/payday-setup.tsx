"use client";

import { useState } from "react";
import { weekdayIndex } from "@/lib/dates";
import { useLife } from "@/lib/store";
import type { Settings } from "@/lib/types";
import { Button, Field, inputClass } from "./ui";

export function PaydaySetup() {
  const { update } = useLife();
  const [cadence, setCadence] = useState("biweekly");
  const [date, setDate] = useState("");
  const needsDate = cadence !== "semimonthly";

  function save() {
    update((draft) => {
      draft.settings.payday_cadence = cadence as Settings["payday_cadence"];
      if (date) {
        draft.settings.payday_anchor = date;
        draft.settings.payday_weekday = weekdayIndex(date);
      }
    });
  }

  return (
    <div className="mt-3 grid gap-2">
      <Field label="How often are you paid?">
        <select className={inputClass} value={cadence} onChange={(event) => setCadence(event.target.value)}>
          <option value="weekly">Weekly</option>
          <option value="biweekly">Every two weeks</option>
          <option value="semimonthly">Twice a month (15th and last day)</option>
          <option value="monthly">Monthly</option>
        </select>
      </Field>
      {needsDate ? <Field label="Next payday"><input className={inputClass} type="date" value={date} onChange={(event) => setDate(event.target.value)} /></Field> : null}
      <Button disabled={needsDate && !date} onClick={save}>Show what I can spend</Button>
    </div>
  );
}
