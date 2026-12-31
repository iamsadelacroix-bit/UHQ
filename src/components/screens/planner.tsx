"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  addDays,
  addMonths,
  daysInMonth,
  endOfWeek,
  formatDated,
  formatShort,
  formatTime,
  formatWeekday,
  quarterOf,
  startOfMonth,
  startOfWeek,
  timesOverlap,
} from "@/lib/dates";
import { useToday } from "@/lib/clock";
import { nowIso, uid } from "@/lib/ids";
import { billsBetween, formatMoney, nextPayday } from "@/lib/money";
import { rememberEdit, useLife } from "@/lib/store";
import { toggleTask } from "@/lib/tasks";
import type { CalendarEvent, Goal, Milestone, Task } from "@/lib/types";
import { CalendarDays, Check, Sparkles, Star } from "lucide-react";
import { CalendarCard } from "../calendar-connect";
import { MonthJump, YearRow } from "../date-jump";
import { ConfirmButton, FormSheet } from "../form-sheet";
import { Button, Card, Empty, Field, Modal, PageTitle, Progress, SegNav, inputClass } from "../ui";

const VIEWS = [
  { id: "/planner", label: "Today" },
  { id: "/planner/week", label: "Week" },
  { id: "/planner/month", label: "Month" },
  { id: "/planner/quarter", label: "Quarter" },
  { id: "/planner/year", label: "Year" },
];

export function PlannerNav({ current }: { current: string }) {
  return <><SegNav items={VIEWS} current={current} /><CalendarCard /></>;
}

export function TaskEditor({ task, date: initialDate, onClose }: { task?: Task | null; date?: string; onClose: () => void }) {
  const { update } = useLife();
  const [title, setTitle] = useState(task?.title ?? "");
  const { today: liveToday } = useToday();
  const [date, setDate] = useState(task?.date ?? initialDate ?? liveToday);
  const [start, setStart] = useState(task?.start ?? "");
  const [end, setEnd] = useState(task?.end ?? "");
  const [tag, setTag] = useState<NonNullable<Task["hub_tag"]>>(task?.hub_tag ?? "personal");
  const [repeat, setRepeat] = useState(task?.repeat_rule ?? "none");
  const [error, setError] = useState("");

  function save() {
    if (!title.trim()) return setError("Add a title.");
    if (start && end && end <= start) return setError("End time must be after start.");
    update((draft) => {
      if (task) {
        const item = draft.tasks.find((row) => row.id === task.id);
        if (!item) return;
        rememberEdit(draft, "tasks", item.id, item);
        Object.assign(item, { title: title.trim(), date, start: start || null, end: end || null, hub_tag: tag, repeat_rule: repeat, due_date: date, updated_at: nowIso() });
      } else {
        draft.tasks.unshift({
          id: uid(), title: title.trim(), notes: "", date, start: start || null, end: end || null, priority_rank: null, done: false,
          hub_tag: tag as Task["hub_tag"], repeat_rule: repeat as Task["repeat_rule"], due_date: date, completed_at: null, updated_at: nowIso(),
        });
      }
    });
    onClose();
  }

  return (
    <Modal title={task ? "Edit task" : "Add task"} open onClose={onClose}>
      <div className="grid gap-3">
        <Field label="Title"><input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="Date"><input className={inputClass} type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Start"><input className={inputClass} type="time" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
          <Field label="End"><input className={inputClass} type="time" value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
        </div>
        <Field label="Tag">
          <select className={inputClass} value={tag} onChange={(e) => setTag(e.target.value as NonNullable<Task["hub_tag"]>)}>
            <option value="home">Home</option><option value="work">Work</option><option value="personal">Personal</option><option value="career">Career</option>
          </select>
        </Field>
        <Field label="Repeat">
          <select className={inputClass} value={repeat} onChange={(e) => setRepeat(e.target.value as Task["repeat_rule"])}>
            <option value="none">Does not repeat</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option>
          </select>
        </Field>
        {error ? <p className="text-sm font-semibold text-[var(--danger)]" role="alert">{error}</p> : null}
        <Button onClick={save}>Save</Button>
        {task ? <ConfirmButton label="Delete task" onConfirm={() => { update((draft) => { draft.tasks = draft.tasks.filter((row) => row.id !== task.id); }); onClose(); }} /> : null}
      </div>
    </Modal>
  );
}

function EventEditor({ event, onClose }: { event: CalendarEvent; onClose: () => void }) {
  const { update } = useLife();
  if (event.source === "ical") {
    return (
      <Modal title={event.title} open onClose={onClose}>
        <div className="grid gap-2">
          <p>{formatWeekday(event.date)}, {formatDated(event.date)}{event.start ? ` · ${formatTime(event.start)}${event.end ? ` – ${formatTime(event.end)}` : ""}` : " · All day"}</p>
          {event.location ? <p className="text-sm">{event.location}</p> : null}
          <p className="text-sm text-[var(--muted)]">This comes from your linked calendar. Change it there and it will update here.</p>
        </div>
      </Modal>
    );
  }
  return (
    <FormSheet
      title="Edit event"
      onClose={onClose}
      start={{ title: event.title, date: event.date, start: event.start ?? "", end: event.end ?? "", location: event.location }}
      fields={[{ key: "title", label: "Title", required: true }, { key: "date", label: "Date", type: "date", required: true }, { key: "start", label: "Start", type: "time" }, { key: "end", label: "End", type: "time" }, { key: "location", label: "Place" }]}
      onSave={(values) => update((draft) => {
        const row = draft.calendar_events.find((item) => item.id === event.id);
        if (row) Object.assign(row, { title: values.title, date: values.date, start: values.start || null, end: values.end || null, location: values.location, updated_at: nowIso() });
      })}
      onDelete={() => update((draft) => { draft.calendar_events = draft.calendar_events.filter((row) => row.id !== event.id); })}
      deleteLabel="Delete event"
    />
  );
}

/** Opens whatever was tapped: tasks and events here, appointments and bills on their own pages. */
function useOpenItem() {
  const { data } = useLife();
  const router = useRouter();
  const [task, setTask] = useState<Task | null>(null);
  const [event, setEvent] = useState<CalendarEvent | null>(null);
  function open(kind: "task" | "event" | "appointment" | "bill", id: string) {
    if (kind === "task") setTask(data.tasks.find((row) => row.id === id) ?? null);
    else if (kind === "event") setEvent(data.calendar_events.find((row) => row.id === id) ?? null);
    else router.push(kind === "bill" ? "/money/bills" : `/appointments?item=${id}`);
  }
  const sheet = task ? <TaskEditor key={task.id} task={task} onClose={() => setTask(null)} /> : event ? <EventEditor key={event.id} event={event} onClose={() => setEvent(null)} /> : null;
  return { open, sheet };
}

export function PlannerTodayScreen() {
  const { data, update } = useLife();
  const { today } = useToday();
  const router = useRouter();
  const params = useSearchParams();
  const requested = params.get("date") ?? "";
  const day = /^\d{4}-\d{2}-\d{2}$/.test(requested) ? requested : today;
  const focus = params.get("item") ?? "";
  const [adding, setAdding] = useState(false);
  const { open, sheet } = useOpenItem();
  const tasks = data.tasks.filter((task) => task.date === day);
  const anytime = tasks.filter((task) => !task.start);
  const timed = tasks.filter((task) => task.start).sort((a, b) => (a.start ?? "").localeCompare(b.start ?? ""));
  const events = data.calendar_events.filter((event) => event.date === day);
  const dayAppointments = data.appointments.filter((item) => item.date === day);
  const priorities = data.priorities.find((item) => item.date === day)?.task_ids ?? [];

  function togglePriority(id: string) {
    update((draft) => {
      let row = draft.priorities.find((item) => item.date === day);
      if (!row) {
        row = { id: uid(), date: day, task_ids: [], updated_at: nowIso() };
        draft.priorities.push(row);
      }
      if (row.task_ids.includes(id)) row.task_ids = row.task_ids.filter((item) => item !== id);
      else if (row.task_ids.length < 3) row.task_ids.push(id);
    });
  }

  useEffect(() => {
    if (!focus) return;
    document.getElementById(`planner-${focus}`)?.scrollIntoView({ block: "center" });
  }, [focus, day]);

  const timeline = [
    ...events.map((event) => ({ kind: "event" as const, start: event.start, title: event.title, id: event.id, end: event.end, done: false })),
    ...dayAppointments.map((item) => ({ kind: "appointment" as const, start: item.start, title: item.title, id: item.id, end: item.end, done: false })),
    ...timed.map((task) => ({ kind: "task" as const, start: task.start, title: task.title, id: task.id, end: task.end, done: task.done })),
  ].sort((a, b) => (a.start ?? "").localeCompare(b.start ?? ""));

  function row(kind: "event" | "appointment" | "task", id: string, title: string, when: string | null, done: boolean) {
    return (
      <div key={id} id={`planner-${id}`} className={`plan-row ${focus === id ? "is-target" : ""}`}>
        {kind === "task" ? <button type="button" role="checkbox" aria-checked={done} aria-label={`Mark ${title} done`} className="plan-check" onClick={() => update((draft) => toggleTask(draft, id, today))}><span className={`check-circle ${done ? "done" : ""}`}>{done ? <Check size={14} /> : null}</span></button> : <span className="plan-check"><span className={`dot ${kind === "event" ? "sage" : "coral"}`} /></span>}
        <button type="button" className="min-w-0 flex-1 py-2 text-left" aria-label={`Open ${title}`} onClick={() => open(kind, id)}>
          <span className={`block font-medium ${done ? "line-through opacity-60" : ""}`}>{title}</span>
          {when ? <span className="block text-sm text-[var(--muted)]">{when}</span> : null}
        </button>
      </div>
    );
  }

  return (
    <div>
      <PageTitle title="Planner" subtitle={day === today ? "Today" : formatDated(day)} action={<Button onClick={() => setAdding(true)}>Add task</Button>} />
      <PlannerNav current="/planner" />
      <div className="mb-3 flex items-center justify-between gap-2">
        <Link className="icon-btn" aria-label="Previous day" href={`/planner?date=${addDays(day, -1)}`}>‹</Link>
        <p className="font-semibold">{formatWeekday(day)}, {formatDated(day)}</p>
        <Link className="icon-btn" aria-label="Next day" href={`/planner?date=${addDays(day, 1)}`}>›</Link>
      </div>
      <MonthJump date={day} onPick={(next) => router.push(`/planner?date=${next}`)} />
      {!tasks.length && !events.length && !dayAppointments.length ? <Empty icon={CalendarDays} title={day === today ? "Today is open ✨ Add your first task and the day can take shape." : "This day is open ✨ Add the first task and it can take shape."} action={<Button onClick={() => setAdding(true)}>+ Add now</Button>} /> : null}
      {events.length || dayAppointments.length || tasks.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {timeline.length ? (
            <Card>
              <h2 className="font-heading text-xl">Schedule</h2>
              {timeline.map((item, index) => {
                const overlap = timeline.some((other, otherIndex) => otherIndex !== index && timesOverlap(item.start, item.end, other.start, other.end));
                return row(item.kind, item.id, item.title, `${formatTime(item.start)}${item.end ? ` – ${formatTime(item.end)}` : ""}${overlap ? " · overlaps another plan" : ""}`, item.done);
              })}
            </Card>
          ) : null}
          {anytime.length ? (
            <Card>
              <h2 className="font-heading text-xl">Anytime</h2>
              {anytime.map((task) => row("task", task.id, task.title, null, task.done))}
            </Card>
          ) : null}
          {tasks.length ? (
            <Card>
              <h2 className="font-heading text-xl">Top 3</h2>
              <p className="text-sm text-[var(--muted)]">{priorities.length >= 3 ? "Three picked. Tap one to swap it out." : "Tap up to three tasks that matter most."}</p>
              <div className="plan-chips mt-3 flex flex-wrap gap-2">
                {tasks.map((task) => {
                  const on = priorities.includes(task.id);
                  return <button key={task.id} type="button" aria-pressed={on} disabled={!on && priorities.length >= 3} className={`soft-chip ${on ? "on" : ""}`} onClick={() => togglePriority(task.id)}>{task.title}</button>;
                })}
              </div>
            </Card>
          ) : null}
        </div>
      ) : null}
      {adding ? <TaskEditor date={day} onClose={() => setAdding(false)} /> : null}
      {sheet}
    </div>
  );
}

export function PlannerWeekScreen() {
  const { data } = useLife();
  const { today } = useToday();
  const [anchor, setAnchor] = useState(today);
  const start = startOfWeek(anchor, data.settings.week_start);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const { open, sheet } = useOpenItem();
  const [selected, setSelected] = useState(today);
  const selectedDay = days.includes(selected) ? selected : days[0];
  const weekEnd = endOfWeek(anchor, data.settings.week_start);
  const weekTasks = data.tasks.filter((task) => task.date && task.date >= start && task.date <= weekEnd);
  const weekDone = weekTasks.filter((task) => task.done).length;
  const weekBills = billsBetween(data.bills, start, weekEnd).filter((bill) => !bill.paid && !(bill.autopay && bill.due < today));
  const allBills = billsBetween(data.bills, start, weekEnd);
  const billTotal = weekBills.reduce((sum, bill) => sum + bill.amount, 0);
  function dayItems(day: string) {
    return [
      ...data.calendar_events.filter((event) => event.date === day).map((event) => ({ id: event.id, title: event.title, start: event.start, kind: "event" as const, tone: "sage", label: "Anytime" })),
      ...data.appointments.filter((item) => item.date === day).map((item) => ({ id: item.id, title: item.title, start: item.start, kind: "appointment" as const, tone: "coral", label: "Anytime" })),
      ...data.tasks.filter((task) => task.date === day).map((task) => ({ id: task.id, title: task.title, start: task.start, kind: "task" as const, tone: "gold", label: task.done ? "Done" : "Anytime" })),
      ...allBills.filter((bill) => bill.due === day).map((bill) => ({ id: bill.id, title: bill.name, start: null, kind: "bill" as const, tone: "orchid", label: bill.paid ? "Paid" : "Bill due" })),
    ].sort((a, b) => (a.start ?? "99").localeCompare(b.start ?? "99"));
  }

  return (
    <div className="hub-planner page-enter grid gap-3">
      <PageTitle kicker={`${formatShort(start)} – ${formatDated(weekEnd)}`} title="Planner" action={
        <div className="flex gap-2">
          <button className="icon-btn" aria-label="Previous week" onClick={() => setAnchor(addDays(start, -7))}>‹</button>
          <button className="icon-btn" aria-label="Next week" onClick={() => setAnchor(addDays(start, 7))}>›</button>
        </div>
      } />
      <PlannerNav current="/planner/week" />
      <MonthJump date={selectedDay} onPick={(next) => { setAnchor(next); setSelected(next); }} />
      <div className="week-strip">
        {days.map((day) => {
          const items = dayItems(day);
          return (
            <button key={day} className={`week-day ${selectedDay === day ? "on" : ""}`} onClick={() => setSelected(day)}>
              <span className="wd">{formatWeekday(day)}</span>
              <span className="dn">{Number(day.slice(8))}</span>
              <span className="week-dots">{items.slice(0, 3).map((item) => <i key={item.id} />)}</span>
            </button>
          );
        })}
      </div>
      <div className="stat-pair">
        <section className="stat-card">
          <p className="k">Week tasks</p>
          <div className="flex items-end justify-between gap-2">
            <p className="v">{weekDone} / {weekTasks.length || 0}</p>
            <span className="mini-badge sage">{weekTasks.length ? Math.round((weekDone / weekTasks.length) * 100) : 0}%</span>
          </div>
          <div className="mt-2"><Progress value={weekTasks.length ? (weekDone / weekTasks.length) * 100 : 0} /></div>
        </section>
        <section className="stat-card">
          <div className="flex items-center justify-between gap-2">
            <p className="k">Bills this week</p>
            {weekBills.length ? <span className="mini-badge gold">{weekBills.length} due</span> : null}
          </div>
          <p className="v">{formatMoney(billTotal, data.settings.hide_amounts)}</p>
          <p className="text-xs text-[var(--ink-muted)]">{weekBills.length ? weekBills.map((bill) => bill.name).join(" · ") : "None due"}</p>
        </section>
      </div>
      {!weekTasks.length && !days.some((day) => dayItems(day).length) ? <Empty icon={CalendarDays} title="This week is a clean page ✨ Add a plan when you are ready." action={<Link href="/planner"><Button>+ Add now</Button></Link>} /> : null}
      {days.map((day) => {
        const items = dayItems(day);
        if (!items.length && day !== selectedDay) return null;
        return (
          <section key={day} className={`day-card ${day === today ? "today" : ""}`}>
            <div className="day-card-head">
              <h2 className="font-heading">{formatWeekday(day)} {formatShort(day)}{day === today ? <span className="mini-badge brand ml-2">Today</span> : null}</h2>
              <span className="text-xs font-semibold text-[var(--ink-muted)]">{items.length} item{items.length === 1 ? "" : "s"}</span>
            </div>
            {items.map((item) => (
              <button key={item.id} className="day-item w-full text-left" onClick={() => open(item.kind, item.id)}>
                <span className={`dot ${item.tone}`} />
                <span>{item.title}</span>
                <span className="when">{item.start ? formatTime(item.start) : item.label}</span>
              </button>
            ))}
            {!items.length ? <p className="py-2 text-sm text-[var(--muted)]">Nothing planned.</p> : null}
          </section>
        );
      })}
      {data.goals.some((goal) => goal.pinned) ? (
        <Card>
          <h2 className="font-heading text-xl">Pinned goals</h2>
          {data.goals.filter((goal) => goal.pinned).map((goal) => <p key={goal.id} className="mt-2 text-sm"><b>{goal.title}</b>{goal.next_step ? ` · ${goal.next_step}` : ""}</p>)}
        </Card>
      ) : null}
      {sheet}
    </div>
  );
}

function monthName(iso: string): string {
  return new Date(`${iso.slice(0, 7)}-01T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
}

function openQuickAdd(date: string) {
  window.dispatchEvent(new CustomEvent("lifehq:quick-add", { detail: { date } }));
}

export function PlannerMonthScreen() {
  const { data } = useLife();
  const { today } = useToday();
  const asked = useSearchParams().get("month") ?? "";
  const [month, setMonth] = useState(/^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? `${asked}-01` : startOfMonth(today));
  const { open, sheet } = useOpenItem();
  const [selected, setSelected] = useState(today.startsWith(month.slice(0, 7)) ? today : month);
  const [dayOpen, setDayOpen] = useState(false);
  const [editorDate, setEditorDate] = useState<string | null>(null);
  const year = Number(month.slice(0, 4));
  const mon = Number(month.slice(5, 7));
  const first = `${month.slice(0, 7)}-01`;
  const lead = data.settings.week_start === "monday" ? (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7 : new Date(`${first}T12:00:00Z`).getUTCDay();
  const count = daysInMonth(year, mon);
  const payday = nextPayday(data.settings, first);
  const monthBills = billsBetween(data.bills, first < selected ? first : selected, selected > `${month.slice(0, 7)}-${count}` ? selected : `${month.slice(0, 7)}-${count}`);

  function marks(day: string) {
    const items = [
      data.calendar_events.some((event) => event.date === day),
      data.tasks.some((task) => task.date === day),
      data.appointments.some((item) => item.date === day),
      monthBills.some((bill) => bill.due === day),
      payday === day,
      data.goals.some((goal) => goal.target_date === day),
    ].filter(Boolean).length;
    return items;
  }

  const dayRows = [
    ...data.calendar_events.filter((event) => event.date === selected).map((event) => ({ kind: "event" as const, id: event.id, title: event.title, start: event.start, note: "" })),
    ...data.appointments.filter((item) => item.date === selected).map((item) => ({ kind: "appointment" as const, id: item.id, title: item.title, start: item.start, note: "" })),
    ...data.tasks.filter((task) => task.date === selected).map((task) => ({ kind: "task" as const, id: task.id, title: task.title, start: task.start, note: task.done ? "Done" : "" })),
    ...monthBills.filter((bill) => bill.due === selected).map((bill) => ({ kind: "bill" as const, id: bill.id, title: bill.name, start: null, note: bill.paid ? "Paid" : "Bill due" })),
  ].sort((a, b) => (a.start ?? "99").localeCompare(b.start ?? "99"));
  const dayList = dayRows.map((item) => (
    <button key={item.id} type="button" className="day-item w-full text-left" onClick={() => { setDayOpen(false); open(item.kind, item.id); }}>
      <span className={`dot ${{ event: "sage", appointment: "coral", task: "gold", bill: "orchid" }[item.kind]}`} />
      <span>{item.title}</span>
      <span className="when">{item.note || formatTime(item.start)}</span>
    </button>
  ));

  function goTo(next: string) {
    const start = startOfMonth(next);
    setMonth(start);
    setSelected(today.startsWith(start.slice(0, 7)) ? today : start);
  }

  function chooseDay(day: string) {
    setSelected(day);
    setDayOpen(true);
  }

  function addFromPlanner(day = selected || today) {
    setSelected(day);
    setDayOpen(false);
    setEditorDate(day);
  }

  return (
    <div className="month-planner">
      <PageTitle title="Month" subtitle={monthName(month)} action={
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => goTo(addMonths(month, -1))}>Previous</Button>
          <Button variant="ghost" onClick={() => goTo(addMonths(month, 1))}>Next</Button>
        </div>
      } />
      <PlannerNav current="/planner/month" />
      <MonthJump date={month} onPick={goTo} />
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-[var(--muted)]">
        {(data.settings.week_start === "monday" ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]).map((label) => <div key={label}>{label}</div>)}
      </div>
      <div className="month-grid mt-1 grid grid-cols-7 gap-1">
        {Array.from({ length: lead }).map((_, i) => <div key={`e${i}`} />)}
        {Array.from({ length: count }, (_, i) => {
          const day = `${month.slice(0, 7)}-${String(i + 1).padStart(2, "0")}`;
          const n = marks(day);
          return (
            <button
              key={day}
              type="button"
              aria-label={formatShort(day)}
              aria-pressed={selected === day}
              onClick={() => chooseDay(day)}
              className={`month-day tap rounded-2xl p-2 text-sm ${selected === day ? "chip-on" : "bg-[var(--surface)]"}`}
            >
              {i + 1}
              <div className="mt-1 flex justify-center gap-0.5">
                {Array.from({ length: Math.min(3, n) }).map((_, idx) => <span key={idx} className="h-1.5 w-1.5 rounded-full bg-[var(--accent-600)]" />)}
                {n > 3 ? <span className="text-xs">+{n - 3}</span> : null}
              </div>
            </button>
          );
        })}
      </div>
      <Card className="mt-4">
        <h2 className="font-heading text-xl">{formatDated(selected)}</h2>
        {dayList}
        <p className="month-hint mt-2 text-sm text-[var(--muted)]">
          Tap a day to add something from{" "}
          <button type="button" className="month-hint-btn" onClick={() => addFromPlanner(selected || today)}>Planner</button>
          {" "}or{" "}
          <button type="button" className="month-hint-btn" onClick={() => openQuickAdd(selected || today)}>Quick Add</button>
          .
        </p>
      </Card>
      {dayOpen ? (
        <Modal title={formatDated(selected)} open onClose={() => setDayOpen(false)}>
          <div className="grid gap-2">
            {dayList}
            {!dayRows.length ? <p className="text-sm text-[var(--muted)]">This day is open. Add something when you are ready.</p> : null}
            <div className="mt-2 flex flex-wrap gap-2">
              <Button onClick={() => addFromPlanner(selected)}>Add task</Button>
              <Button variant="soft" onClick={() => { setDayOpen(false); openQuickAdd(selected); }}>Add something else</Button>
            </div>
          </div>
        </Modal>
      ) : null}
      {sheet}
      {editorDate ? <TaskEditor date={editorDate} onClose={() => setEditorDate(null)} /> : null}
    </div>
  );
}

function GoalCard({ goal, onEdit }: { goal: Goal; onEdit: () => void }) {
  const { data, update } = useLife();
  const steps = data.milestones.filter((item) => item.goal_id === goal.id);
  const pct = goal.progress_mode === "milestones" && steps.length
    ? (steps.filter((item) => item.done).length / steps.length) * 100
    : goal.target_value ? (goal.progress_value / goal.target_value) * 100 : goal.progress_value;
  const pinnedFull = !goal.pinned && data.goals.filter((row) => row.pinned).length >= 3;
  return (
    <Card>
      <h3 className="font-heading text-xl">{goal.title}</h3>
      <div className="mt-2"><Progress value={pct} /></div>
      <p className="mt-2 text-sm">{Math.min(100, Math.round(pct))}%{pct >= 100 ? " · Done" : ""}{goal.target_date ? ` · by ${formatDated(goal.target_date)}` : ""}</p>
      {goal.next_step ? <p className="text-sm text-[var(--muted)]">Next: {goal.next_step}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="soft" aria-label={`Edit ${goal.title}`} onClick={onEdit}>Edit</Button>
        <Button variant="ghost" disabled={pinnedFull} aria-label={`${goal.pinned ? "Unpin" : "Pin"} ${goal.title}`} onClick={() => update((draft) => {
          const item = draft.goals.find((row) => row.id === goal.id);
          if (item) item.pinned = !item.pinned;
        })}>{goal.pinned ? "Unpin" : pinnedFull ? "3 already pinned" : "Pin"}</Button>
      </div>
    </Card>
  );
}

function GoalSheet({ goal, horizon, start, end, onClose }: { goal?: Goal; horizon: Goal["horizon"]; start: string; end: string; onClose: () => void }) {
  const { data, update } = useLife();
  const steps = goal ? data.milestones.filter((item) => item.goal_id === goal.id).length : 0;
  const byMilestones = goal?.progress_mode === "milestones" && steps > 0;
  const percent = goal ? Math.round((goal.progress_value / (goal.target_value || 100)) * 100) : 0;
  return (
    <FormSheet
      title={goal ? "Edit goal" : horizon === "year" ? "Add yearly goal" : "Add quarter goal"}
      onClose={onClose}
      start={goal ? { title: goal.title, next: goal.next_step, date: goal.target_date ?? "", progress: String(percent) } : { date: end }}
      fields={[
        { key: "title", label: "Goal", required: true },
        { key: "next", label: "Next step (optional)" },
        { key: "date", label: "By when (optional)", type: "date" },
        ...(goal && !byMilestones ? [{ key: "progress", label: "How far along, in %", type: "number" as const, max: 100 }] : []),
      ]}
      onSave={(values) => update((draft) => {
        const next = { title: values.title, next_step: values.next, target_date: values.date || null, updated_at: nowIso() };
        const row = draft.goals.find((item) => item.id === goal?.id);
        if (row) Object.assign(row, next, byMilestones ? {} : { progress_mode: "percent", progress_value: Number(values.progress || 0), target_value: 100 });
        else draft.goals.unshift({ id: uid(), horizon, start, end, progress_mode: horizon === "quarter" ? "milestones" : "percent", progress_value: 0, target_value: 100, pinned: horizon === "quarter" && draft.goals.filter((item) => item.pinned).length < 3, icon: "flag", ...next });
      })}
      onDelete={goal ? () => update((draft) => {
        draft.goals = draft.goals.filter((row) => row.id !== goal.id);
        draft.milestones = draft.milestones.filter((row) => row.goal_id !== goal.id);
      }) : undefined}
      deleteLabel="Delete goal"
    >
      {byMilestones ? <p className="text-sm text-[var(--muted)]">Progress fills in as you tick its milestones.</p> : null}
    </FormSheet>
  );
}

export function PlannerQuarterScreen() {
  const { data, update } = useLife();
  const { today } = useToday();
  const [viewDate, setViewDate] = useState(today);
  const quarter = quarterOf(viewDate);
  const goals = data.goals.filter((goal) => goal.horizon === "quarter" && goal.start <= quarter.end && goal.end >= quarter.start);
  const goalIds = new Set(goals.map((goal) => goal.id));
  const milestones = data.milestones.filter((item) => goalIds.has(item.goal_id));
  const [editing, setEditing] = useState<Goal | "new" | null>(null);
  const [milestoneOpen, setMilestoneOpen] = useState<Milestone | "new" | null>(null);
  const milestone = milestoneOpen === "new" ? null : milestoneOpen;
  const months = [0, 1, 2].map((offset) => addMonths(quarter.start, offset).slice(0, 7));
  const keyDates = [
    ...billsBetween(data.bills.filter((bill) => bill.repeat === "yearly" || bill.repeat === "none"), quarter.start, quarter.end).map((bill) => ({ id: bill.id, label: bill.name, date: bill.due })),
    ...data.credentials.filter((item) => item.expires && item.expires >= quarter.start && item.expires <= quarter.end).map((item) => ({ id: item.id, label: item.name, date: item.expires as string })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  return (
    <div>
      <PageTitle title={`Q${quarter.quarter} ${quarter.year}`} subtitle={`${formatShort(quarter.start)} – ${formatShort(quarter.end)}`} action={
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => setViewDate(addMonths(quarter.start, -3))}>Previous</Button>
          <Button variant="ghost" onClick={() => setViewDate(addMonths(quarter.start, 3))}>Next</Button>
        </div>
      } />
      <PlannerNav current="/planner/quarter" />
      <YearRow year={quarter.year} onPick={(next) => setViewDate(`${next}${quarter.start.slice(4)}`)} />
      {!goals.length ? <Empty icon={Star} title="This quarter is ready for a goal ✨ Name one thing you want to grow." action={<Button onClick={() => setEditing("new")}>+ Add now</Button>} /> : (
        <>
          <div className="grid gap-3 md:grid-cols-2">{goals.map((goal) => <GoalCard key={goal.id} goal={goal} onEdit={() => setEditing(goal)} />)}</div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={() => setEditing("new")}>+ Add goal</Button>
            <Button variant="soft" onClick={() => setMilestoneOpen("new")}>+ Add milestone</Button>
          </div>
        </>
      )}
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {months.map((month) => (
          <Card key={month}>
            <h2 className="font-heading text-xl">{monthName(month)}</h2>
            {milestones.filter((item) => (item.due ?? "").startsWith(month)).map((item) => (
              <div key={item.id} className="plan-row">
                <button type="button" role="checkbox" aria-checked={item.done} aria-label={`Mark ${item.title} done`} className="plan-check" onClick={() => update((draft) => {
                  const row = draft.milestones.find((entry) => entry.id === item.id);
                  if (row) { row.done = !row.done; row.updated_at = nowIso(); }
                })}><span className={`check-circle ${item.done ? "done" : ""}`}>{item.done ? <Check size={14} /> : null}</span></button>
                <button type="button" className="flex-1 py-2 text-left" aria-label={`Edit ${item.title}`} onClick={() => setMilestoneOpen(item)}>{item.title}{item.due ? <span className="block text-sm text-[var(--muted)]">{formatShort(item.due)}</span> : null}</button>
              </div>
            ))}
            {!milestones.some((item) => (item.due ?? "").startsWith(month)) ? <p className="mt-2 text-sm text-[var(--muted)]">No milestones this month.</p> : null}
          </Card>
        ))}
      </div>
      <Card className="mt-4">
        <h2 className="font-heading text-xl">Key dates</h2>
        {keyDates.length ? keyDates.map((item) => <p key={item.id} className="mt-2 text-sm">{formatShort(item.date)} · {item.label}</p>) : <p className="mt-2 text-sm text-[var(--muted)]">No one-time bills or renewals this quarter.</p>}
      </Card>
      {editing ? <GoalSheet key={editing === "new" ? "new" : editing.id} goal={editing === "new" ? undefined : editing} horizon="quarter" start={quarter.start} end={quarter.end} onClose={() => setEditing(null)} /> : null}
      {milestoneOpen ? (
        <FormSheet
          title={milestone ? "Edit milestone" : "Add milestone"}
          onClose={() => setMilestoneOpen(null)}
          start={milestone ? { title: milestone.title, goal: milestone.goal_id, due: milestone.due ?? "" } : { due: quarter.end }}
          fields={[{ key: "title", label: "Milestone", required: true }, { key: "goal", label: "For which goal", type: "select", options: goals.map((goal) => ({ id: goal.id, label: goal.title })) }, { key: "due", label: "By when", type: "date", required: true }]}
          onSave={(values) => update((draft) => {
            const next = { title: values.title, goal_id: values.goal, due: values.due, updated_at: nowIso() };
            const row = draft.milestones.find((item) => item.id === milestone?.id);
            if (row) Object.assign(row, next);
            else draft.milestones.push({ id: uid(), done: false, ...next });
            const goal = draft.goals.find((item) => item.id === values.goal);
            if (goal && goal.progress_mode !== "milestones") goal.progress_mode = "milestones";
          })}
          onDelete={milestone ? () => update((draft) => { draft.milestones = draft.milestones.filter((row) => row.id !== milestone.id); }) : undefined}
          deleteLabel="Delete milestone"
        />
      ) : null}
    </div>
  );
}

export function PlannerYearScreen() {
  const { data } = useLife();
  const { today } = useToday();
  const thisYear = Number(today.slice(0, 4));
  // In December the year worth planning is the next one.
  const [picked, setPicked] = useState(today.slice(5, 7) === "12" ? thisYear + 1 : thisYear);
  const year = String(picked);
  const [editing, setEditing] = useState<Goal | "new" | null>(null);
  const goals = data.goals.filter((goal) => goal.horizon === "year" && goal.start.slice(0, 4) <= year && (goal.target_date && goal.target_date > goal.end ? goal.target_date : goal.end).slice(0, 4) >= year);
  const done = data.tasks.filter((task) => task.done && (task.completed_at ?? "").startsWith(year)).length;
  const checkins = data.checkins.filter((item) => item.date.startsWith(year)).length;
  const highlights = [
    ...data.goals.flatMap((goal) => goal.target_date?.startsWith(year) && goal.target_date >= today ? [{ id: goal.id, label: goal.title, date: goal.target_date }] : []),
    ...data.appointments.filter((item) => item.date.startsWith(year) && item.date >= today).map((item) => ({ id: item.id, label: item.title, date: item.date })),
    ...data.calendar_events.filter((event) => event.date.startsWith(year) && event.date >= today).map((event) => ({ id: event.id, label: event.title, date: event.date })),
  ].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8);
  return (
    <div>
      <PageTitle title={year} subtitle="Year view" />
      <PlannerNav current="/planner/year" />
      <YearRow year={picked} onPick={setPicked} />
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {Array.from({ length: 12 }, (_, i) => {
          const month = `${year}-${String(i + 1).padStart(2, "0")}`;
          const label = new Date(Date.UTC(Number(year), i, 1)).toLocaleString("en-US", { month: "short", timeZone: "UTC" });
          const count = data.calendar_events.filter((event) => event.date.startsWith(month)).length + data.tasks.filter((task) => (task.date ?? "").startsWith(month)).length + data.appointments.filter((item) => item.date.startsWith(month)).length;
          return (
            <Link key={label} href={`/planner/month?month=${month}`} className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3 text-sm font-medium">
              <span className="block">{label}</span>
              <span className="text-xs text-[var(--muted)]">{count ? `${count} item${count === 1 ? "" : "s"}` : "Open"}</span>
            </Link>
          );
        })}
      </div>
      {!goals.length ? <div className="mt-4"><Empty icon={Sparkles} title="This year is ready for a wish ✨ Add a yearly goal and watch it grow." action={<Button onClick={() => setEditing("new")}>+ Add now</Button>} /></div> : <div className="mt-4 grid gap-3 md:grid-cols-2">{goals.map((goal) => <GoalCard key={goal.id} goal={goal} onEdit={() => setEditing(goal)} />)}</div>}
      {goals.length ? <Button className="mt-3" onClick={() => setEditing("new")}>+ Add yearly goal</Button> : null}
      <Card className="mt-4">
        <h2 className="font-heading text-xl">Coming up</h2>
        {highlights.length ? highlights.map((item) => <p key={item.id} className="mt-2 text-sm">{formatShort(item.date)} · {item.label}</p>) : <p className="mt-2 text-sm text-[var(--muted)]">Nothing dated in {year} yet.</p>}
      </Card>
      <Card className="mt-4">
        <h2 className="font-heading text-xl">Year review</h2>
        <p className="mt-2 text-sm">Tasks done: {done || "none yet"}</p>
        <p className="text-sm">Check-ins logged: {checkins || "none yet"}</p>
        <p className="text-sm">Savings goals: {data.savings_goals.length ? data.savings_goals.map((goal) => `${goal.name} ${Math.round((goal.saved / Math.max(goal.target, 1)) * 100)}%`).join(", ") : "none yet"}</p>
      </Card>
      {editing ? <GoalSheet key={editing === "new" ? `new-${year}` : editing.id} goal={editing === "new" ? undefined : editing} horizon="year" start={`${year}-01-01`} end={`${year}-12-31`} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}
