import { addDays, todayISO, weekdayIndex } from "./dates";
import type { Checkin, LifeData, Transaction } from "./types";

export const PATTERN_DAYS_NEEDED = 85;

export interface DayPair {
  date: string;
  mood: number | null;
  sleep: number | null;
  exercise: number | null;
  spend: number | null;
  paydayLike: boolean;
}

export function spendingByDate(transactions: Transaction[]): Record<string, number> {
  const map: Record<string, number> = {};
  for (const tx of transactions) {
    if (tx.amount >= 0 || tx.category === "Transfer" || tx.category === "Income") continue;
    map[tx.date] = (map[tx.date] ?? 0) + Math.abs(tx.amount);
  }
  return map;
}

export function pairedDays(data: LifeData, days: number, today = todayISO()): DayPair[] {
  const spend = spendingByDate(data.transactions);
  const payday = data.settings.payday_weekday;
  const rows: DayPair[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const date = addDays(today, -i);
    const checkin = data.checkins.find((item) => item.date === date);
    rows.push({
      date,
      mood: checkin?.mood ?? null,
      sleep: checkin?.sleep_hours ?? null,
      exercise: checkin?.exercise_min ?? null,
      spend: spend[date] ?? null,
      paydayLike: payday != null && weekdayIndex(date) === payday,
    });
  }
  return rows;
}

export function average(values: Array<number | null>): { value: number | null; n: number } {
  const present = values.filter((value): value is number => value != null);
  if (!present.length) return { value: null, n: 0 };
  return { value: present.reduce((sum, value) => sum + value, 0) / present.length, n: present.length };
}

export function pearson(xs: number[], ys: number[]): number | null {
  if (xs.length !== ys.length || xs.length < 3) return null;
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i += 1) {
    const vx = xs[i] - mx;
    const vy = ys[i] - my;
    num += vx * vy;
    dx += vx * vx;
    dy += vy * vy;
  }
  if (!dx || !dy) return null;
  return num / Math.sqrt(dx * dy);
}

export function coverage(data: LifeData, days = 60, today = todayISO()): { both: number; checkins: number; spendDays: number } {
  const rows = pairedDays(data, days, today);
  return {
    both: rows.filter((row) => row.mood != null && row.spend != null).length,
    checkins: rows.filter((row) => row.mood != null).length,
    spendDays: rows.filter((row) => row.spend != null).length,
  };
}

export function shortSleepSpendPattern(data: LifeData, today = todayISO()): {
  ready: boolean;
  daysUsed: number;
  needed: number;
  message: string;
} {
  const rows = pairedDays(data, 120, today).filter((row) => !row.paydayLike);
  const pairs: { sleep: number; nextSpend: number }[] = [];
  for (let i = 0; i < rows.length - 1; i += 1) {
    const sleep = rows[i].sleep;
    const nextSpend = rows[i + 1].spend;
    if (sleep == null || nextSpend == null) continue;
    pairs.push({ sleep, nextSpend });
  }
  if (pairs.length < PATTERN_DAYS_NEEDED) {
    return {
      ready: false,
      daysUsed: pairs.length,
      needed: PATTERN_DAYS_NEEDED,
      message: `Not enough days yet (${pairs.length} of about ${PATTERN_DAYS_NEEDED}). Patterns need more days, and payday-like days are held out.`,
    };
  }
  const short = pairs.filter((pair) => pair.sleep < 6);
  const rest = pairs.filter((pair) => pair.sleep >= 6);
  if (short.length < 8 || rest.length < 8) {
    return {
      ready: false,
      daysUsed: pairs.length,
      needed: PATTERN_DAYS_NEEDED,
      message: "Not enough short-sleep days yet to compare spending afterward.",
    };
  }
  const shortAvg = short.reduce((sum, pair) => sum + pair.nextSpend, 0) / short.length;
  const restAvg = rest.reduce((sum, pair) => sum + pair.nextSpend, 0) / rest.length;
  const corr = pearson(
    pairs.map((pair) => pair.sleep),
    pairs.map((pair) => pair.nextSpend),
  );
  return {
    ready: true,
    daysUsed: pairs.length,
    needed: PATTERN_DAYS_NEEDED,
    message: `Pattern, not cause: after shorter sleep, next-day spending averaged $${shortAvg.toFixed(0)} versus $${restAvg.toFixed(0)} otherwise${corr == null ? "" : ` (correlation ${corr.toFixed(2)})`}. Compared within non-payday days.`,
  };
}

export function loggedAverage(checkins: Checkin[], key: keyof Pick<Checkin, "mood" | "energy" | "sleep_hours" | "water" | "exercise_min">) {
  return average(checkins.map((item) => item[key]));
}
