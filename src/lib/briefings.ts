import { addDays, formatShort, formatTime, nowTime, todayISO } from "./dates";
import { dayItems, EVENING, type DayItem } from "./day";
import { formatMoney, nextPayday, safeToSpend, unpaidBills } from "./money";
import { choresOn, dayRoutine, progressOf } from "./routines";
import type { BriefingType, LifeData, Routine, Task } from "./types";

export const BRIEFING_NAMES: Record<BriefingType, string> = { morning: "Morning", afternoon: "Evening", sunday: "Sunday roundup" };

function line(label: string, value: string): string {
  return `${label}: ${value}`;
}

/** Which briefing fits this moment. The evening one is stored as "afternoon", its name before it moved. */
export function briefingTypeForClock(clock: string): "morning" | "afternoon" {
  return clock >= EVENING ? "afternoon" : "morning";
}

export interface Briefing {
  hello: string;
  /** The morning or night routine, when there is one that runs today. */
  routine: Routine | null;
  /** Everything with a time, and everything on the calendar, in order. */
  schedule: DayItem[];
  priorities: Task[];
  /** Tasks for today without a time that are not already a priority. */
  tasks: DayItem[];
  chores: Routine[];
  bills: ReturnType<typeof unpaidBills>;
  spend: string;
  payday: string;
  email: number;
  water: number;
}

/** What a briefing holds right now. The screen, Today and the saved text are all written from this. */
export function briefingFor(data: LifeData, type: "morning" | "afternoon", today: string, clock: string): Briefing {
  const hide = data.settings.hide_amounts;
  const name = data.settings.display_name || "there";
  const evening = type === "afternoon";
  const items = dayItems(data, today);
  const schedule = items.filter((item) => item.start || item.kind !== "task").sort((a, b) => (a.start ?? "").localeCompare(b.start ?? ""));
  const chosen = data.priorities.find((item) => item.date === today)?.task_ids ?? [];
  const priorities = chosen.map((id) => data.tasks.find((task) => task.id === id)).filter((task): task is Task => Boolean(task));
  const loose = items.filter((item) => item.kind === "task" && !item.start);
  const due = data.tasks.filter((task) => task.due_date === today && task.date !== null && task.date !== today)
    .map((task): DayItem => ({ id: task.id, title: task.title, start: null, end: null, place: task.notes, kind: "task", done: task.done, missed: false }));
  const spend = safeToSpend(data, today);
  const payday = nextPayday(data.settings, today);
  const routine = dayRoutine(data, evening ? "night" : "morning");
  return {
    hello: evening
      ? `Good ${clock >= EVENING || clock < "12:00" ? "evening" : "afternoon"}, ${name}. Here is what is left for ${formatShort(today)}.`
      : `Good morning, ${name}. Here is ${formatShort(today)}.`,
    routine: routine && progressOf(data, routine, today).due ? routine : null,
    schedule,
    priorities,
    tasks: [...loose, ...due].filter((item) => evening || !chosen.includes(item.id)),
    chores: choresOn(data, today),
    bills: unpaidBills(data.bills, today).filter((bill) => bill.due <= addDays(today, 3)),
    spend: spend.amount == null ? "Set your payday to see this" : spend.overBy ? `$0, over plan by ${formatMoney(spend.overBy, hide)}` : formatMoney(spend.amount, hide),
    payday: payday ? formatShort(payday) : "Not set",
    email: data.email_cache.filter((email) => email.important && !email.handled).length,
    water: data.water_logs.filter((item) => item.date === today).reduce((sum, item) => sum + item.amount, 0),
  };
}

function planned(item: DayItem): string {
  return `${item.start ? `${formatTime(item.start)} ` : ""}${item.title}`;
}

export function generateBriefing(data: LifeData, type: BriefingType, today = todayISO(), clock = nowTime()): string {
  const hide = data.settings.hide_amounts;

  if (type !== "sunday") {
    const brief = briefingFor(data, type, today, clock);
    const open = <T extends { done: boolean; missed?: boolean }>(list: T[]) => list.filter((item) => !item.done && !item.missed);
    const schedule = open(brief.schedule).map(planned);
    if (type === "morning") {
      const yesterday = data.checkins.find((item) => item.date === addDays(today, -1));
      const tasks = open(brief.tasks);
      const plan = [...(brief.routine ? [brief.routine.title] : []), ...schedule];
      return [
        brief.hello,
        line("Schedule", plan.length ? plan.join("; ") : "Nothing on the calendar."),
        line("Top priorities", brief.priorities.length ? brief.priorities.map((task) => task.title).join(", ") : "None chosen yet."),
        tasks.length ? line("Due today", tasks.map((task) => task.title).join(", ")) : "",
        brief.bills.length ? line("Bills in 3 days", brief.bills.map((bill) => `${bill.name} ${formatMoney(bill.amount, hide)}`).join(", ")) : "",
        line("Safe to spend today", `${brief.spend}.`),
        line("Next payday", `${brief.payday}.`),
        line("Important email", brief.email ? `${brief.email} waiting.` : "None waiting."),
        yesterday ? `Yesterday: mood ${yesterday.mood}/5, sleep ${yesterday.sleep_hours} hours.` : "",
      ].filter(Boolean).join("\n");
    }
    const tasks = open(brief.tasks);
    const chores = brief.chores.filter((routine) => !progressOf(data, routine, today).complete);
    return [
      brief.hello,
      line("Schedule for today", schedule.length ? schedule.join("; ") : "All checked off."),
      tasks.length ? line("Still open today", tasks.map((task) => task.title).join(", ")) : "",
      brief.routine ? line(brief.routine.title, progressOf(data, brief.routine, today).complete ? "Done." : progressOf(data, brief.routine, today).steps.filter((step) => !step.done).map((step) => step.title).join(", ")) : "",
      chores.length ? line("Around the house and for you", chores.map((routine) => routine.title).join(", ")) : "",
      `Water so far: ${brief.water} of ${data.settings.water_goal} ${data.settings.water_unit}.`,
    ].filter(Boolean).join("\n");
  }

  const weekStart = addDays(today, -6);
  const done = data.tasks.filter((task) => task.completed_at && task.completed_at.slice(0, 10) >= weekStart).length;
  const spent = data.transactions
    .filter((tx) => tx.date >= weekStart && tx.date <= today && tx.amount < 0)
    .reduce((sum, tx) => sum + Math.abs(tx.amount), 0);
  const budget = data.budgets.reduce((sum, lineItem) => sum + lineItem.amount, 0);
  const moods = data.checkins.filter((item) => item.date >= weekStart && item.date <= today);
  const avgMood = moods.length ? (moods.reduce((sum, item) => sum + item.mood, 0) / moods.length).toFixed(1) : null;
  const nextBills = unpaidBills(data.bills, today).filter((bill) => bill.due <= addDays(today, 7));
  return [
    `Sunday roundup for the week ending ${formatShort(today)}.`,
    `Tasks done: ${done}.`,
    budget ? `Spending ${formatMoney(spent, hide)} of ${formatMoney(budget, hide)} weekly budget.` : `Spending this week: ${formatMoney(spent, hide)}.`,
    avgMood ? `Average mood: ${avgMood}/5 from ${moods.length} check-ins.` : "No check-ins this week yet.",
    line("Bills next week", nextBills.length ? nextBills.map((bill) => bill.name).join(", ") : "None listed."),
    data.goals.filter((goal) => goal.pinned).length
      ? `Pinned goals: ${data.goals.filter((goal) => goal.pinned).map((goal) => goal.title).join(", ")}.`
      : "No pinned goals yet.",
  ].join("\n");
}
