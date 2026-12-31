import type { WeekStart } from "./types";

export const TZ = "America/New_York";

let clientZone = TZ;

export function isValidTimeZone(zone: string): boolean {
  try {
    Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

export function deviceTimeZone(): string {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return zone && isValidTimeZone(zone) ? zone : TZ;
}

export function resolveTimeZone(saved?: string | null): string {
  if (saved && isValidTimeZone(saved)) return saved;
  if (typeof window !== "undefined") return deviceTimeZone();
  return TZ;
}

export function setClientTimeZone(zone: string) {
  if (typeof window === "undefined") return;
  clientZone = resolveTimeZone(zone);
}

function zoneOr(explicit?: string): string {
  if (explicit && isValidTimeZone(explicit)) return explicit;
  if (typeof window !== "undefined") return clientZone;
  return TZ;
}

export function todayISO(now = new Date(), timeZone?: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: zoneOr(timeZone),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function nowTime(now = new Date(), timeZone?: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: zoneOr(timeZone),
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now);
}

export function weekdayInZone(now = new Date(), timeZone?: string): number {
  const label = new Intl.DateTimeFormat("en-US", { timeZone: zoneOr(timeZone), weekday: "short" }).format(now);
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(label);
}

export function hourInZone(now = new Date(), timeZone?: string): number {
  const hour = new Intl.DateTimeFormat("en-US", {
    timeZone: zoneOr(timeZone),
    hour: "numeric",
    hourCycle: "h23",
  }).format(now);
  const value = Number(hour);
  return value === 24 ? 0 : value;
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
}

export function addDays(iso: string, days: number): string {
  const date = parseISODate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function diffDays(from: string, to: string): number {
  const a = parseISODate(from).getTime();
  const b = parseISODate(to).getTime();
  return Math.round((b - a) / 86400000);
}

export function weekdayIndex(iso: string): number {
  return parseISODate(iso).getUTCDay();
}

export function startOfWeek(iso: string, weekStart: WeekStart): string {
  const day = weekdayIndex(iso);
  const offset = weekStart === "monday" ? (day + 6) % 7 : day;
  return addDays(iso, -offset);
}

export function endOfWeek(iso: string, weekStart: WeekStart): string {
  return addDays(startOfWeek(iso, weekStart), 6);
}

export function startOfMonth(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1 + months, 1, 12));
  const last = daysInMonth(date.getUTCFullYear(), date.getUTCMonth() + 1);
  const day = Math.min(d, last);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function formatLong(iso: string): string {
  return parseISODate(iso).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function formatShort(iso: string): string {
  return parseISODate(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** The short date with its year, for anywhere a person can move between years. */
export function formatDated(iso: string): string {
  return `${formatShort(iso)}, ${iso.slice(0, 4)}`;
}

export function formatWeekday(iso: string): string {
  return parseISODate(iso).toLocaleDateString("en-US", {
    weekday: "short",
    timeZone: "UTC",
  });
}

export function formatTime(value: string | null | undefined): string {
  if (!value) return "Anytime";
  const [hourRaw, minuteRaw] = value.split(":");
  const hour = Number(hourRaw);
  const minute = Number(minuteRaw);
  if (Number.isNaN(hour) || Number.isNaN(minute)) return value;
  const suffix = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${suffix}`;
}

export function greeting(now = new Date(), timeZone?: string): string {
  const hour = hourInZone(now, timeZone);
  if (hour < 5 || hour >= 21) return "Good night";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function formatClock(now = new Date(), timeZone?: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: zoneOr(timeZone),
    hour: "numeric",
    minute: "2-digit",
  }).format(now);
}

export function minutesUntil(start: string | null | undefined, clock: string): number | null {
  const target = timeToMinutes(start ?? null);
  const current = timeToMinutes(clock);
  if (target == null || current == null) return null;
  return target - current;
}

export function countdownLabel(minutes: number | null): string {
  if (minutes == null) return "";
  if (minutes <= 0) return "now";
  if (minutes < 60) return `in ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!rest) return hours === 1 ? "in 1 hour" : `in ${hours} hours`;
  return `in ${hours} hr ${rest} min`;
}

export function quarterOf(iso: string): { year: number; quarter: number; start: string; end: string } {
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  const quarter = Math.ceil(month / 3);
  const startMonth = (quarter - 1) * 3 + 1;
  const endMonth = startMonth + 2;
  const endDay = daysInMonth(year, endMonth);
  return {
    year,
    quarter,
    start: `${year}-${String(startMonth).padStart(2, "0")}-01`,
    end: `${year}-${String(endMonth).padStart(2, "0")}-${String(endDay).padStart(2, "0")}`,
  };
}

export function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

export function nextRepeatDate(iso: string, rule: "daily" | "weekly" | "monthly"): string {
  if (rule === "daily") return addDays(iso, 1);
  if (rule === "weekly") return addDays(iso, 7);
  return addMonths(iso, 1);
}

export function timeToMinutes(value: string | null): number | null {
  if (!value) return null;
  const [h, m] = value.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

export function timesOverlap(
  aStart: string | null,
  aEnd: string | null,
  bStart: string | null,
  bEnd: string | null,
): boolean {
  const as = timeToMinutes(aStart);
  const bs = timeToMinutes(bStart);
  if (as == null || bs == null) return false;
  const ae = timeToMinutes(aEnd) ?? as + 60;
  const be = timeToMinutes(bEnd) ?? bs + 60;
  return as < be && bs < ae;
}

/** The next time a day of the month comes around. The 31st becomes the last day of a shorter month. */
export function nextMonthDay(day: number, today: string): string {
  const on = (month: string) => {
    const [year, number] = month.split("-").map(Number);
    return `${month.slice(0, 7)}-${String(Math.min(day, daysInMonth(year, number))).padStart(2, "0")}`;
  };
  const first = `${today.slice(0, 7)}-01`;
  const here = on(first);
  return here >= today ? here : on(addMonths(first, 1));
}
