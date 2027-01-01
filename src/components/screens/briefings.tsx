"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { useEffect, useEffectEvent, useState } from "react";
import { BRIEFING_NAMES, briefingFor, briefingTypeForClock, generateBriefing } from "@/lib/briefings";
import { useToday } from "@/lib/clock";
import { addDays, formatShort } from "@/lib/dates";
import { EVENING, itemHref, openItems, type DayItem } from "@/lib/day";
import { nowIso, uid } from "@/lib/ids";
import { formatMoney } from "@/lib/money";
import { draftFrom, type RoutineDraft } from "@/lib/routines";
import { useLife } from "@/lib/store";
import type { BriefingType, Routine } from "@/lib/types";
import { ConfirmButton } from "../form-sheet";
import { HabitTiles } from "../habits";
import { PlanCheck, planTime } from "../plan-check";
import { DayRoutineCard, RoutineCard, RoutineEditor } from "../routines";
import { Button, Card, PageTitle } from "../ui";

const TYPES: BriefingType[] = ["morning", "afternoon", "sunday"];

function PlanList({ title, items, date, empty }: { title: string; items: DayItem[]; date: string; empty?: string }) {
  if (!items.length && !empty) return null;
  const left = items.filter((item) => !item.done && !item.missed).length;
  return (
    <section className="routine-card" aria-label={title}>
      <h2 className="routine-title">{title}</h2>
      {items.length ? <p className="routine-when">{left ? `${left} left to check off` : "All checked off"}</p> : <p className="mt-1 text-sm">{empty}</p>}
      <ul>
        {items.map((item) => (
          <li key={`${item.kind}-${item.id}`} className="day-row">
            <PlanCheck item={item} />
            <Link href={itemHref(item.kind, item.id, date)} className="day-open">
              <span className="min-w-0">
                <span className={`day-title ${item.done || item.missed ? "done" : ""}`}>{item.title}</span>
                <span className="day-meta">{item.missed ? "Didn’t happen" : `${planTime(item)}${item.kind === "task" ? "" : ` · ${item.place}`}`}</span>
              </span>
              <ChevronRight size={18} aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Fact({ label, value, href }: { label: string; value: string; href: string }) {
  return <Link href={href} className="brief-fact"><span>{label}</span><span className="num">{value} <ChevronRight size={16} aria-hidden /></span></Link>;
}

export function BriefingsScreen() {
  const { data, update, ready } = useLife();
  const { today, clock } = useToday();
  const params = useSearchParams();
  const focus = params.get("item") ?? "";
  const asked = TYPES.find((item) => item === params.get("type") || (params.get("type") === "evening" && item === "afternoon"));
  const [picked, setPicked] = useState<BriefingType | null>(null);
  const [editing, setEditing] = useState<RoutineDraft | null>(null);
  const type = picked ?? asked ?? briefingTypeForClock(clock);
  const notes = data.assistant_notes.filter((note) => note.kind === "briefing");
  const older = data.briefings.filter((item) => item.date < today || item.id === focus);
  const unread = data.briefings.some((item) => !item.read_at);
  const hide = data.settings.hide_amounts;

  useEffect(() => {
    if (!focus) return;
    document.getElementById(`briefing-${focus}`)?.scrollIntoView({ block: "center" });
  }, [focus]);

  const markRead = useEffectEvent(() => update((draft) => {
    for (const item of draft.briefings) if (!item.read_at) Object.assign(item, { read_at: nowIso(), updated_at: nowIso() });
  }));
  useEffect(() => {
    if (ready && unread) markRead();
  }, [ready, unread]);

  function routineCard(routine: Routine) {
    return <RoutineCard key={routine.id} routine={routine} onEdit={() => setEditing(draftFrom({ data, routine }))} />;
  }

  const brief = type === "sunday" ? null : briefingFor(data, type, today, clock);
  const yesterdayOpen = openItems(data, addDays(today, -1)).length;
  const todayOpen = openItems(data, today).length;
  const schedule = brief ? <PlanList title={type === "morning" ? "Schedule" : "Schedule for today"} items={brief.schedule} date={today} empty="Nothing on the calendar today." /> : null;

  return (
    <div>
      <PageTitle title="Briefings" subtitle="Your day in one place. Check things off as you go." />
      <div className="seg-tabs mb-4" role="group" aria-label="Which briefing">
        {TYPES.map((item) => <button key={item} type="button" aria-pressed={type === item} className={`seg-tab ${type === item ? "active" : ""}`} onClick={() => setPicked(item)}>{BRIEFING_NAMES[item]}</button>)}
      </div>

      {brief ? <p className="brief-hello">{brief.hello}</p> : null}

      {brief && type === "morning" ? (
        <div className="grid gap-3">
          {yesterdayOpen ? <Link href="/planner" className="brief-fact card"><span>Close out yesterday</span><span>{yesterdayOpen} left <ChevronRight size={16} aria-hidden /></span></Link> : null}
          <DayRoutineCard slot="morning" />
          {schedule}
          <PlanList title="Top priorities" date={today} empty="None chosen yet. Pick up to three in the Planner."
            items={brief.priorities.map((task) => ({ id: task.id, title: task.title, start: task.start, end: task.end, place: "", kind: "task", done: task.done, missed: false }))} />
          <PlanList title="Due today" items={brief.tasks} date={today} />
          {brief.bills.length ? (
            <section className="routine-card" aria-label="Bills in 3 days">
              <h2 className="routine-title">Bills in 3 days</h2>
              {brief.bills.map((bill) => <Fact key={bill.id} label={`${bill.name} · ${bill.due === today ? "today" : formatShort(bill.due)}`} value={formatMoney(bill.amount, hide)} href="/money/bills" />)}
            </section>
          ) : null}
          <section className="routine-card" aria-label="Money and email">
            <Fact label="Safe to spend today" value={brief.spend} href="/money/budget" />
            <Fact label="Next payday" value={brief.payday} href="/money" />
            <Fact label="Important email" value={brief.email ? `${brief.email} waiting` : "None waiting"} href="/inbox" />
          </section>
        </div>
      ) : null}

      {brief && type === "afternoon" ? (
        <div className="grid gap-3">
          {schedule}
          <PlanList title="Still open today" items={brief.tasks} date={today} />
          <DayRoutineCard slot="night" />
          {brief.chores.map(routineCard)}
          <section className="routine-card brief-water" aria-label="Water">
            <span><span className="routine-title">Water</span><span className="routine-when">{brief.water} of {data.settings.water_goal} {data.settings.water_unit}</span></span>
            <Button variant="soft" aria-label="Add a glass of water" onClick={() => update((draft) => { draft.water_logs.push({ id: uid(), date: today, time: clock, amount: 1, updated_at: nowIso() }); })}>+ Add</Button>
          </section>
          {data.settings.prefs.habits.length ? <HabitTiles /> : null}
          {clock >= EVENING ? <Link href="/planner" className="brief-fact card"><span>{todayOpen ? "Close out today" : "Today is closed out"}</span><span>{todayOpen ? `${todayOpen} left` : "See it"} <ChevronRight size={16} aria-hidden /></span></Link> : null}
        </div>
      ) : null}

      {type === "sunday" ? (
        <Card>
          <ul className="grid gap-2">
            {generateBriefing(data, "sunday", today, clock).split("\n").map((line) => <li key={line} className="rounded-2xl bg-[var(--page)] px-3 py-2 text-sm">{line}</li>)}
          </ul>
        </Card>
      ) : null}

      {notes.map((note) => (
        <Card key={note.id} className="mt-3">
          <h2 className="font-heading text-xl">Assistant note</h2>
          <p className="mt-2 text-sm">{note.body}</p>
        </Card>
      ))}

      {older.length ? (
        <details className="mt-5" open={Boolean(focus) || undefined}>
          <summary className="tap cursor-pointer py-2 font-semibold">Earlier briefings</summary>
          <div className="grid gap-3">
            {older.map((item) => (
              <div key={item.id} id={`briefing-${item.id}`} className={focus === item.id ? "is-target" : ""}>
                <Card>
                  <h2 className="font-heading text-xl">{BRIEFING_NAMES[item.type]} · {formatShort(item.date)}</h2>
                  <ul className="mt-3 grid gap-2">
                    {item.generated_text.split("\n").filter(Boolean).map((line) => (
                      <li key={line} className="rounded-2xl bg-[var(--page)] px-3 py-2 text-sm">{line}</li>
                    ))}
                  </ul>
                  <div className="mt-3"><ConfirmButton label="Delete" onConfirm={() => update((draft) => { draft.briefings = draft.briefings.filter((row) => row.id !== item.id); })} /></div>
                </Card>
              </div>
            ))}
          </div>
        </details>
      ) : null}
      {editing ? <RoutineEditor key={editing.id} start={editing} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}
