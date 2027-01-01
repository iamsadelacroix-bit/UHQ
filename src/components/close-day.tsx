"use client";

import Link from "next/link";
import { useToday } from "@/lib/clock";
import { addDays, formatWeekday } from "@/lib/dates";
import { dayItems, moveTask, toggleMissed } from "@/lib/day";
import { useLife } from "@/lib/store";
import { PlanCheck, planTime } from "./plan-check";
import { Progress } from "./ui";

/** The end-of-day list: everything on the day gets checked off, or owned up to, before the next day opens. */
export function CloseDay({ date, locked }: { date: string; locked?: boolean }) {
  const { data, update } = useLife();
  const { today } = useToday();
  const items = dayItems(data, date).sort((a, b) => (a.start ?? "99").localeCompare(b.start ?? "99"));
  if (!items.length) return null;
  const left = items.filter((item) => !item.done && !item.missed).length;
  const isToday = date === today;
  const name = isToday ? "today" : "yesterday";
  const nextName = isToday ? "tomorrow" : "today";
  return (
    <section className="routine-card mb-4" aria-label={`Close out ${name}`}>
      <span className="routine-label">Closing shift</span>
      <h2 className="routine-title">{left ? `Close out ${name}` : isToday ? "Today is closed out" : "Yesterday is closed out"}</h2>
      <p className="routine-when mb-3">{left ? `${left} of ${items.length} still open.${locked ? ` Finish ${formatWeekday(date)} to open ${nextName}.` : " Check everything off and tomorrow opens."}` : "Everything is accounted for. Rest easy."}</p>
      <Progress value={((items.length - left) / items.length) * 100} />
      {left && !locked ? <Link href={`/planner?date=${addDays(date, 1)}`} className="pill-btn mt-3 inline-flex">Go through them</Link> : left ? (
        <ul className="mt-2">
          {items.map((item) => (
            <li key={`${item.kind}-${item.id}`} className="day-row">
              <PlanCheck item={item} />
              <span className="day-open close-row">
                <span className="min-w-0">
                  <span className={`day-title ${item.done || item.missed ? "done" : ""}`}>{item.title}</span>
                  <span className="day-meta">{item.missed ? "Didn’t happen" : planTime(item)}</span>
                </span>
                {item.done ? null : item.kind === "task" ? (
                  <button type="button" className="close-alt" aria-label={`Move ${item.title} to ${nextName}`} onClick={() => update((draft) => moveTask(draft, item.id, today))}>Move to {nextName}</button>
                ) : (
                  <button type="button" className="close-alt" aria-label={item.missed ? `Put ${item.title} back` : `${item.title} didn’t happen`} onClick={() => update((draft) => toggleMissed(draft, item.kind, item.id))}>{item.missed ? "Put back" : "Didn’t happen"}</button>
                )}
              </span>
            </li>
          ))}
        </ul>
      ) : isToday ? <Link href={`/planner?date=${addDays(date, 1)}`} className="pill-btn mt-3 inline-flex">See tomorrow</Link> : null}
    </section>
  );
}
