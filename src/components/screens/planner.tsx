"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  addDays,
  addMonths,
  daysInMonth,
  endOfWeek,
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
import { nextPayday } from "@/lib/money";
import { rememberEdit, useLife } from "@/lib/store";
import type { Goal, Task } from "@/lib/types";
import { CalendarDays, Sparkles, Star } from "lucide-react";
import { Button, Card, Empty, Field, Modal, PageTitle, Progress, inputClass } from "../ui";

const VIEWS = [
  { id: "/planner", label: "Today" },
  { id: "/planner/week", label: "Week" },
  { id: "/planner/month", label: "Month" },
  { id: "/planner/quarter", label: "Quarter" },
  { id: "/planner/year", label: "Year" },
];

export function PlannerNav({ current }: { current: string }) {
  return (
    <div className="seg-tabs mb-4">
      {VIEWS.map((view) => (
        <Link key={view.id} href={view.id} className={`seg-tab ${current === view.id ? "active" : ""}`}>
          {view.label}
        </Link>
      ))}
    </div>
  );
}

function TaskEditor({ task, date: initialDate, onClose }: { task?: Task | null; date?: string; onClose: () => void }) {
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
        {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
        <Button onClick={save}>Save</Button>
      </div>
    </Modal>
  );
}

export function PlannerTodayScreen() {
  const { data, update } = useLife();
  const { today } = useToday();
  const params = useSearchParams();
  const requested = params.get("date") ?? "";
  const day = /^\d{4}-\d{2}-\d{2}$/.test(requested) ? requested : today;
  const focus = params.get("item") ?? "";
  const [editor, setEditor] = useState<Task | null | undefined>(undefined);
  const tasks = data.tasks.filter((task) => task.date === day);
  const anytime = tasks.filter((task) => !task.start);
  const timed = tasks.filter((task) => task.start).sort((a, b) => (a.start ?? "").localeCompare(b.start ?? ""));
  const events = data.calendar_events.filter((event) => event.date === day);
  const dayAppointments = data.appointments.filter((item) => item.date === day);
  const calendar = data.connections.find((item) => item.provider === "google_calendar");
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

  return (
    <div>
      <PageTitle title="Planner" subtitle={day === today ? "Today" : formatShort(day)} action={<Button onClick={() => setEditor(null)}>Add task</Button>} />
      <PlannerNav current="/planner" />
      {calendar?.status !== "connected" ? <p className="mb-3 text-sm text-[var(--muted)]">Showing Life HQ tasks and manual events. Connect Google Calendar or import an iCal file in Settings.</p> : null}
      {!tasks.length && !events.length && !dayAppointments.length ? <Empty icon={CalendarDays} title={day === today ? "Today is open ✨ Add your first task and the day can take shape." : "This day is open ✨ Add the first task and it can take shape."} action={<Button onClick={() => setEditor(null)}>+ Add now</Button>} /> : null}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="font-heading text-xl">Timeline</h2>
          {[...events.map((event) => ({ kind: "event" as const, start: event.start, title: event.title, id: event.id, end: event.end })), ...dayAppointments.map((item) => ({ kind: "appointment" as const, start: item.start, title: item.title, id: item.id, end: item.end })), ...timed.map((task) => ({ kind: "task" as const, start: task.start, title: task.title, id: task.id, end: task.end, done: task.done }))].sort((a, b) => (a.start ?? "").localeCompare(b.start ?? "")).map((item, index, list) => {
            const overlap = list.some((other, otherIndex) => otherIndex !== index && timesOverlap(item.start, item.end, other.start, other.end));
            return (
              <div key={item.id} id={`planner-${item.id}`} className={`mt-3 flex items-start justify-between gap-2 rounded-2xl bg-[var(--page)] p-3 ${focus === item.id ? "is-target" : ""}`}>
                <div>
                  <p className="text-sm font-medium">{formatTime(item.start)} · {item.title}</p>
                  {overlap ? <p className="text-xs text-[var(--muted)]">Overlap</p> : null}
                </div>
                {item.kind === "task" ? <button className="text-sm text-[var(--brand)]" onClick={() => setEditor(data.tasks.find((task) => task.id === item.id) ?? null)}>Edit</button> : null}
              </div>
            );
          })}
        </Card>
        <Card>
          <h2 className="font-heading text-xl">Anytime</h2>
          {anytime.map((task) => (
            <div key={task.id} id={`planner-${task.id}`} className={`mt-3 flex items-center justify-between gap-2 ${focus === task.id ? "is-target" : ""}`}>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={task.done} onChange={() => update((draft) => {
                  const item = draft.tasks.find((row) => row.id === task.id);
                  if (item) { item.done = !item.done; item.completed_at = item.done ? nowIso() : null; }
                })} />
                {task.title}
              </label>
              <button className="text-sm text-[var(--brand)]" onClick={() => togglePriority(task.id)}>{priorities.includes(task.id) ? "Priority" : "Make priority"}</button>
            </div>
          ))}
          <h3 className="mt-4 font-medium">Top 3</h3>
          <p className="text-sm text-[var(--muted)]">{priorities.length}/3 selected. Timed tasks can also be marked from Edit.</p>
          {timed.map((task) => (
            <button key={task.id} className="mt-2 block text-sm text-[var(--brand)]" onClick={() => togglePriority(task.id)}>
              {priorities.includes(task.id) ? "Remove" : "Add"} {task.title}
            </button>
          ))}
        </Card>
      </div>
      {editor !== undefined ? <TaskEditor task={editor} date={day} onClose={() => setEditor(undefined)} /> : null}
    </div>
  );
}

export function PlannerWeekScreen() {
  const { data, update } = useLife();
  const { today } = useToday();
  const [anchor, setAnchor] = useState(today);
  const start = startOfWeek(anchor, data.settings.week_start);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const [moveId, setMoveId] = useState<string | null>(null);

  function moveTask(task: Task, date: string) {
    if (task.repeat_rule !== "none" && !confirm("Move only this one? Cancel keeps it. Use Tasks to change the series.")) return;
    update((draft) => {
      const item = draft.tasks.find((row) => row.id === task.id);
      if (item) { item.date = date; item.due_date = date; item.updated_at = nowIso(); }
    });
  }

  const [selected, setSelected] = useState(today);
  const selectedDay = days.includes(selected) ? selected : days[0];
  const weekEnd = endOfWeek(anchor, data.settings.week_start);
  const weekTasks = data.tasks.filter((task) => task.date && task.date >= start && task.date <= weekEnd);
  const weekDone = weekTasks.filter((task) => task.done).length;
  const weekBills = data.bills.filter((bill) => bill.due_date >= start && bill.due_date <= weekEnd && !bill.paid_dates.includes(bill.due_date));
  const billTotal = weekBills.reduce((sum, bill) => sum + bill.amount, 0);
  function dayItems(day: string) {
    return [
      ...data.calendar_events.filter((event) => event.date === day).map((event) => ({ id: event.id, title: event.title, start: event.start, kind: "Event", tone: "sage" })),
      ...data.appointments.filter((item) => item.date === day).map((item) => ({ id: item.id, title: item.title, start: item.start, kind: item.place || "Appointment", tone: "coral" })),
      ...data.tasks.filter((task) => task.date === day).map((task) => ({ id: task.id, title: task.title, start: task.start, kind: "Task", tone: "gold" })),
      ...data.bills.filter((bill) => bill.due_date === day).map((bill) => ({ id: bill.id, title: bill.name, start: null, kind: "Bill", tone: "orchid" })),
    ].sort((a, b) => (a.start ?? "99").localeCompare(b.start ?? "99"));
  }

  return (
    <div className="hub-planner page-enter grid gap-3">
      <PageTitle kicker={`${formatShort(start)} – ${formatShort(weekEnd)}`} title="Planner" action={
        <div className="flex gap-2">
          <button className="icon-btn" aria-label="Previous" onClick={() => setAnchor(addDays(start, -7))}>‹</button>
          <button className="icon-btn" aria-label="Next" onClick={() => setAnchor(addDays(start, 7))}>›</button>
        </div>
      } />
      <PlannerNav current="/planner/week" />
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
          <p className="v">${billTotal.toFixed(0)}</p>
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
              <button key={item.id} className="day-item w-full text-left" onClick={() => item.kind === "Task" ? setMoveId(item.id) : setSelected(day)}>
                <span className={`dot ${item.tone}`} />
                <span>{item.title}</span>
                <span className="when">{item.start ? formatTime(item.start) : "Anytime"}</span>
              </button>
            ))}
            {moveId && day === selectedDay ? <Button className="mt-2" variant="soft" onClick={() => {
              const task = data.tasks.find((item) => item.id === moveId);
              if (task) moveTask(task, selectedDay);
              setMoveId(null);
            }}>Place here</Button> : null}
          </section>
        );
      })}
      <Card>
        <h2 className="font-heading text-xl">Weekly goals</h2>
        {data.goals.filter((goal) => goal.pinned).map((goal) => <p key={goal.id} className="mt-2 text-sm">{goal.title}: {goal.next_step}</p>)}
      </Card>
    </div>
  );
}

function openQuickAdd(date: string) {
  window.dispatchEvent(new CustomEvent("lifehq:quick-add", { detail: { date } }));
}

export function PlannerMonthScreen() {
  const { data } = useLife();
  const { today } = useToday();
  const [month, setMonth] = useState(startOfMonth(today));
  const [selected, setSelected] = useState(today);
  const [dayOpen, setDayOpen] = useState(false);
  const [editorDate, setEditorDate] = useState<string | null>(null);
  const year = Number(month.slice(0, 4));
  const mon = Number(month.slice(5, 7));
  const first = `${month.slice(0, 7)}-01`;
  const lead = data.settings.week_start === "monday" ? (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7 : new Date(`${first}T12:00:00Z`).getUTCDay();
  const count = daysInMonth(year, mon);
  const payday = nextPayday(data.settings, first);

  function marks(day: string) {
    const items = [
      data.calendar_events.some((event) => event.date === day),
      data.tasks.some((task) => task.date === day),
      data.bills.some((bill) => bill.due_date === day),
      payday === day,
      data.goals.some((goal) => goal.target_date === day),
    ].filter(Boolean).length;
    return items;
  }

  const dayEvents = data.calendar_events.filter((event) => event.date === selected);
  const dayTasks = data.tasks.filter((task) => task.date === selected);
  const dayBills = data.bills.filter((bill) => bill.due_date === selected);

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
      <PageTitle title="Month" subtitle={month.slice(0, 7)} action={
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => setMonth(startOfMonth(addMonths(month, -1)))}>Previous</Button>
          <Button variant="ghost" onClick={() => setMonth(startOfMonth(addMonths(month, 1)))}>Next</Button>
        </div>
      } />
      <PlannerNav current="/planner/month" />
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
                {n > 3 ? <span className="text-[10px]">+{n - 3}</span> : null}
              </div>
            </button>
          );
        })}
      </div>
      <Card className="mt-4">
        <h2 className="font-heading text-xl">{formatShort(selected)}</h2>
        {dayEvents.map((event) => <p key={event.id} className="mt-2 text-sm">{event.title}</p>)}
        {dayTasks.map((task) => <p key={task.id} className="mt-2 text-sm">{task.title}</p>)}
        {dayBills.map((bill) => <p key={bill.id} className="mt-2 text-sm">Bill: {bill.name}</p>)}
        <p className="month-hint mt-2 text-sm text-[var(--muted)]">
          Tap a day to add something from{" "}
          <button type="button" className="month-hint-btn" onClick={() => addFromPlanner(selected || today)}>Planner</button>
          {" "}or{" "}
          <button type="button" className="month-hint-btn" onClick={() => openQuickAdd(selected || today)}>Quick Add</button>
          .
        </p>
      </Card>
      {dayOpen ? (
        <Modal title={formatShort(selected)} open onClose={() => setDayOpen(false)}>
          <div className="grid gap-2">
            {dayEvents.map((event) => <p key={event.id} className="text-sm">{event.title}</p>)}
            {dayTasks.map((task) => <p key={task.id} className="text-sm">{task.title}</p>)}
            {dayBills.map((bill) => <p key={bill.id} className="text-sm">Bill: {bill.name}</p>)}
            {!dayEvents.length && !dayTasks.length && !dayBills.length ? <p className="text-sm text-[var(--muted)]">This day is open. Add something when you are ready.</p> : null}
            <div className="mt-2 flex flex-wrap gap-2">
              <Button onClick={() => addFromPlanner(selected)}>Planner</Button>
              <Button variant="soft" onClick={() => { setDayOpen(false); openQuickAdd(selected); }}>Quick Add</Button>
            </div>
          </div>
        </Modal>
      ) : null}
      {editorDate ? <TaskEditor date={editorDate} onClose={() => setEditorDate(null)} /> : null}
    </div>
  );
}

function GoalCard({ goal }: { goal: Goal }) {
  const { data, update } = useLife();
  const pct = goal.progress_mode === "milestones"
    ? (data.milestones.filter((item) => item.goal_id === goal.id && item.done).length / Math.max(1, data.milestones.filter((item) => item.goal_id === goal.id).length)) * 100
    : goal.target_value ? (goal.progress_value / goal.target_value) * 100 : goal.progress_value;
  return (
    <Card>
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-heading text-xl">{goal.title}</h3>
        <button className="text-sm text-[var(--brand)]" onClick={() => update((draft) => {
          const item = draft.goals.find((row) => row.id === goal.id);
          if (!item) return;
          if (!item.pinned && draft.goals.filter((row) => row.pinned).length >= 3) {
            alert("Unpin another goal first. Up to 3 can stay pinned.");
            return;
          }
          item.pinned = !item.pinned;
        })}>{goal.pinned ? "Unpin" : "Pin"}</button>
      </div>
      <div className="mt-2"><Progress value={pct} /></div>
      <p className="mt-2 text-sm">{Math.min(100, Math.round(pct))}%{pct >= 100 ? " · Done" : ""}</p>
      <p className="text-sm text-[var(--muted)]">{goal.next_step || "No next step"} · {goal.target_date ?? "No date"}</p>
      <div className="mt-3 flex gap-2">
        <Button variant="soft" onClick={() => update((draft) => {
          const item = draft.goals.find((row) => row.id === goal.id);
          if (item) item.progress_value = Math.min(item.target_value || 100, item.progress_value + 1);
        })}>Update progress</Button>
        <Button variant="ghost" onClick={() => update((draft) => {
          draft.goals = draft.goals.filter((row) => row.id !== goal.id);
          draft.milestones = draft.milestones.filter((row) => row.goal_id !== goal.id);
        })}>Delete</Button>
      </div>
    </Card>
  );
}

export function PlannerQuarterScreen() {
  const { data, update } = useLife();
  const { today } = useToday();
  const [shift, setShift] = useState(0);
  const base = quarterOf(today);
  const monthShift = shift * 3;
  const viewDate = addMonths(base.start, monthShift);
  const quarter = quarterOf(viewDate);
  const goals = data.goals.filter((goal) => goal.horizon === "quarter" && goal.start <= quarter.end && goal.end >= quarter.start);
  const goalIds = new Set(goals.map((goal) => goal.id));
  const milestones = data.milestones.filter((item) => goalIds.has(item.goal_id));
  const months = [0, 1, 2].map((offset) => addMonths(quarter.start, offset).slice(0, 7));
  const keyDates = [
    ...data.bills.filter((bill) => bill.due_date >= quarter.start && bill.due_date <= quarter.end).map((bill) => ({ id: bill.id, label: bill.name, date: bill.due_date })),
    ...data.credentials.filter((item) => item.expires && item.expires >= quarter.start && item.expires <= quarter.end).map((item) => ({ id: item.id, label: item.name, date: item.expires as string })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const [title, setTitle] = useState("");
  const [milestone, setMilestone] = useState("");

  return (
    <div>
      <PageTitle title={`Q${quarter.quarter} ${quarter.year}`} subtitle={`${formatShort(quarter.start)} – ${formatShort(quarter.end)}`} action={
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => setShift(shift - 1)}>Previous</Button>
          <Button variant="ghost" onClick={() => setShift(shift + 1)}>Next</Button>
        </div>
      } />
      <PlannerNav current="/planner/quarter" />
      {!goals.length ? <Empty icon={Star} title="This quarter is ready for a goal ✨ Name one thing you want to grow." action={<Button onClick={() => document.getElementById("quarter-goal")?.focus()}>+ Add now</Button>} /> : <div className="grid gap-3 md:grid-cols-2">{goals.map((goal) => <GoalCard key={goal.id} goal={goal} />)}</div>}
      <Card className="mt-4">
        <h2 className="font-heading text-xl">Add quarter goal</h2>
        <div className="mt-3 flex gap-2">
          <input id="quarter-goal" className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Goal title" />
          <Button onClick={() => {
            if (!title.trim()) return;
            update((draft) => {
              draft.goals.unshift({
                id: uid(), title: title.trim(), horizon: "quarter", start: quarter.start, end: quarter.end, progress_mode: "milestones",
                progress_value: 0, target_value: 100, pinned: draft.goals.filter((goal) => goal.pinned).length < 3, icon: "flag", next_step: "", target_date: quarter.end, updated_at: nowIso(),
              });
            });
            setTitle("");
          }}>Save</Button>
        </div>
      </Card>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {months.map((month) => (
          <Card key={month}>
            <h2 className="font-heading text-xl">{month}</h2>
            {milestones.filter((item) => (item.due ?? "").startsWith(month)).map((item) => (
              <label key={item.id} className="mt-2 flex items-center gap-2 text-sm">
                <input type="checkbox" checked={item.done} onChange={() => update((draft) => {
                  const row = draft.milestones.find((entry) => entry.id === item.id);
                  if (row) row.done = !row.done;
                })} />
                {item.title}
              </label>
            ))}
            {!milestones.some((item) => (item.due ?? "").startsWith(month)) ? <p className="mt-2 text-sm text-[var(--muted)]">No milestones this month.</p> : null}
          </Card>
        ))}
      </div>
      <Card className="mt-4">
        <h2 className="font-heading text-xl">Add milestone</h2>
        <div className="mt-3 flex gap-2">
          <input className={inputClass} value={milestone} onChange={(e) => setMilestone(e.target.value)} placeholder="Milestone title" />
          <Button variant="soft" onClick={() => {
            const goal = goals[0];
            if (!goal || !milestone.trim()) return;
            update((draft) => draft.milestones.push({ id: uid(), goal_id: goal.id, title: milestone.trim(), due: quarter.end, done: false, updated_at: nowIso() }));
            setMilestone("");
          }}>Add milestone</Button>
        </div>
        {milestones.filter((item) => item.due && (item.due < quarter.start || item.due > quarter.end)).map((item) => (
          <p key={item.id} className="mt-2 text-sm text-[var(--muted)]">{item.title} is outside this quarter.</p>
        ))}
      </Card>
      <Card className="mt-4">
        <h2 className="font-heading text-xl">Key dates</h2>
        {keyDates.length ? keyDates.map((item) => <p key={item.id} className="mt-2 text-sm">{formatShort(item.date)} · {item.label}</p>) : <p className="mt-2 text-sm text-[var(--muted)]">No bills or renewals in this quarter.</p>}
      </Card>
    </div>
  );
}

export function PlannerYearScreen() {
  const { data, update } = useLife();
  const { today } = useToday();
  const year = today.slice(0, 4);
  const [title, setTitle] = useState("");
  const goals = data.goals.filter((goal) => goal.horizon === "year");
  const done = data.tasks.filter((task) => task.done && (task.completed_at ?? "").startsWith(year)).length;
  const checkins = data.checkins.filter((item) => item.date.startsWith(year)).length;
  const highlights = [
    ...data.bills.filter((bill) => bill.due_date.startsWith(year)).map((bill) => ({ id: bill.id, label: bill.name, date: bill.due_date })),
    ...data.calendar_events.filter((event) => event.date.startsWith(year)).slice(0, 6).map((event) => ({ id: event.id, label: event.title, date: event.date })),
  ].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8);
  return (
    <div>
      <PageTitle title={year} subtitle="Year view" />
      <PlannerNav current="/planner/year" />
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {Array.from({ length: 12 }, (_, i) => {
          const month = `${year}-${String(i + 1).padStart(2, "0")}`;
          const label = new Date(Date.UTC(Number(year), i, 1)).toLocaleString("en-US", { month: "short", timeZone: "UTC" });
          const count = data.calendar_events.filter((event) => event.date.startsWith(month)).length + data.tasks.filter((task) => (task.date ?? "").startsWith(month)).length;
          return (
            <Link key={label} href="/planner/month" className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3 text-sm font-medium">
              <span className="block">{label}</span>
              <span className="text-xs text-[var(--muted)]">{count ? `${count} items` : "Open month"}</span>
            </Link>
          );
        })}
      </div>
      {!goals.length ? <div className="mt-4"><Empty icon={Sparkles} title="This year is ready for a wish ✨ Add a yearly goal and watch it grow." action={<Button onClick={() => document.getElementById("year-goal")?.focus()}>+ Add now</Button>} /></div> : <div className="mt-4 grid gap-3 md:grid-cols-2">{goals.map((goal) => <GoalCard key={goal.id} goal={goal} />)}</div>}
      <Card className="mt-4">
        <h2 className="font-heading text-xl">Add yearly goal</h2>
        <div className="mt-3 flex gap-2">
          <input id="year-goal" className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} />
          <Button onClick={() => {
            if (!title.trim()) return;
            update((draft) => draft.goals.unshift({
              id: uid(), title: title.trim(), horizon: "year", start: `${year}-01-01`, end: `${year}-12-31`, progress_mode: "percent",
              progress_value: 0, target_value: 100, pinned: false, icon: "flag", next_step: "", target_date: `${year}-12-31`, updated_at: nowIso(),
            }));
            setTitle("");
          }}>Save</Button>
        </div>
      </Card>
      <Card className="mt-4">
        <h2 className="font-heading text-xl">Highlights</h2>
        {highlights.length ? highlights.map((item) => <p key={item.id} className="mt-2 text-sm">{formatShort(item.date)} · {item.label}</p>) : <p className="mt-2 text-sm text-[var(--muted)]">No highlights yet.</p>}
      </Card>
      <Card className="mt-4">
        <h2 className="font-heading text-xl">Year review</h2>
        <p className="mt-2 text-sm">Tasks done: {done || "No data yet"}</p>
        <p className="text-sm">Check-ins logged: {checkins || "No data yet"}</p>
        <p className="text-sm">Savings goals: {data.savings_goals.length ? data.savings_goals.map((goal) => `${goal.name} ${Math.round((goal.saved / Math.max(goal.target, 1)) * 100)}%`).join(", ") : "No data yet"}</p>
      </Card>
    </div>
  );
}
