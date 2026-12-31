import { addDays, formatShort, formatTime, nowTime, todayISO } from "./dates";
import { formatMoney, nextPayday, safeToSpend } from "./money";
import type { BriefingType, LifeData } from "./types";

function line(label: string, value: string | null | undefined): string {
  if (!value) return `${label}: Not available right now.`;
  return `${label}: ${value}`;
}

export function briefingTypeForHour(hour: number, weekday: number, times?: { afternoon?: string; sunday?: string }): BriefingType {
  const afternoon = Number((times?.afternoon ?? "14:00").slice(0, 2));
  const sunday = Number((times?.sunday ?? "10:00").slice(0, 2));
  if (weekday === 0 && hour >= sunday) return "sunday";
  if (hour >= afternoon) return "afternoon";
  return "morning";
}

export function generateBriefing(data: LifeData, type: BriefingType, today = todayISO(), clock = nowTime()): string {
  const hide = data.settings.hide_amounts;
  const name = data.settings.display_name || "there";
  const events = data.calendar_events.filter((event) => event.date === today);
  const tasks = data.tasks.filter((task) => !task.done && (task.date === today || task.due_date === today));
  const priorities = data.priorities.find((item) => item.date === today);
  const priorityTitles = (priorities?.task_ids ?? [])
    .map((id) => data.tasks.find((task) => task.id === id)?.title)
    .filter(Boolean);
  const billsSoon = data.bills.filter((bill) => bill.due_date >= today && bill.due_date <= addDays(today, 3) && !bill.paid_dates.includes(bill.due_date));
  const spend = safeToSpend(data, today);
  const payday = nextPayday(data.settings, today);
  const important = data.email_cache.filter((email) => email.important && !email.handled);
  const yesterday = data.checkins.find((item) => item.date === addDays(today, -1));
  const todayCheckin = data.checkins.find((item) => item.date === today);
  const water = data.water_logs.filter((item) => item.date === today).reduce((sum, item) => sum + item.amount, 0);

  if (type === "morning") {
    return [
      `Good morning, ${name}. Here is ${formatShort(today)}.`,
      line("Schedule", events.length ? events.map((event) => `${formatTime(event.start)} ${event.title}`).join("; ") : "Nothing on the calendar."),
      line("Top priorities", priorityTitles.length ? priorityTitles.join(", ") : "None chosen yet."),
      line("Due today", tasks.length ? tasks.map((task) => task.title).join(", ") : "No tasks due."),
      line("Bills in 3 days", billsSoon.length ? billsSoon.map((bill) => `${bill.name} ${formatMoney(bill.amount, hide)}`).join(", ") : "None."),
      spend.amount == null
        ? "Safe to spend: Set your payday to calculate this."
        : spend.overBy
          ? `Safe to spend: $0, over plan by ${formatMoney(spend.overBy, hide)}.`
          : `Safe to spend today: ${formatMoney(spend.amount, hide)}.`,
      payday ? `Next payday: ${formatShort(payday)}.` : "Next payday: not set.",
      line("Important email", important.length ? `${important.length} waiting` : "None waiting."),
      yesterday
        ? `Yesterday: mood ${yesterday.mood}/5, sleep ${yesterday.sleep_hours} hours.`
        : "Yesterday's check-in is missing. A short check-in today would help.",
    ].join("\n");
  }

  if (type === "afternoon") {
    const left = tasks.filter((task) => !task.done);
    const timed = [
      ...events.map((event) => ({ title: event.title, start: event.start })),
      ...tasks.filter((task) => task.start).map((task) => ({ title: task.title, start: task.start })),
    ].sort((a, b) => (a.start ?? "").localeCompare(b.start ?? ""));
    const nextEvent = timed.find((event) => (event.start ?? "23:59") >= clock);
    return [
      `Afternoon check, ${name}.`,
      line("Still open today", left.length ? left.map((task) => task.title).join(", ") : "Nothing left on today's list."),
      line("Next event", nextEvent ? `${formatTime(nextEvent.start)} ${nextEvent.title}` : "No later events."),
      `Water so far: ${water} of ${data.settings.water_goal} ${data.settings.water_unit}.`,
      todayCheckin ? "Today's check-in is saved." : "One nudge: a 30-second check-in is still open.",
    ].join("\n");
  }

  const weekStart = addDays(today, -6);
  const done = data.tasks.filter((task) => task.completed_at && task.completed_at.slice(0, 10) >= weekStart).length;
  const spent = data.transactions
    .filter((tx) => tx.date >= weekStart && tx.date <= today && tx.amount < 0)
    .reduce((sum, tx) => sum + Math.abs(tx.amount), 0);
  const budget = data.budgets.reduce((sum, lineItem) => sum + lineItem.amount, 0);
  const moods = data.checkins.filter((item) => item.date >= weekStart && item.date <= today);
  const avgMood = moods.length ? (moods.reduce((sum, item) => sum + item.mood, 0) / moods.length).toFixed(1) : null;
  const nextBills = data.bills.filter((bill) => bill.due_date > today && bill.due_date <= addDays(today, 7));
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
