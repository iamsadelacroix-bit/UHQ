import { addDays, startOfWeek, todayISO } from "./dates";
import type { Habit, HabitLog, LifeData } from "./types";

export function habitValue(logs: HabitLog[], habitId: string, today: string, period: Habit["period"], weekStart: LifeData["settings"]["week_start"]) {
  if (period === "day") {
    return logs.filter((log) => log.habit_id === habitId && log.date === today).reduce((sum, log) => sum + log.value, 0);
  }
  const start = startOfWeek(today, weekStart);
  const end = addDays(start, 6);
  return logs.filter((log) => log.habit_id === habitId && log.date >= start && log.date <= end).reduce((sum, log) => sum + log.value, 0);
}

export function habitStreak(logs: HabitLog[], habit: Habit, today = todayISO()) {
  let streak = 0;
  for (let offset = 0; offset < 60; offset += 1) {
    const date = addDays(today, -offset);
    const value = logs.filter((log) => log.habit_id === habit.id && log.date === date).reduce((sum, log) => sum + log.value, 0);
    if (habit.period === "day") {
      if (value >= habit.goal) streak += 1;
      else if (offset === 0) continue;
      else break;
    } else {
      if (value > 0) streak += 1;
      else if (offset === 0) continue;
      else break;
    }
  }
  return streak;
}

export function checkinStreak(dates: string[], today = todayISO()) {
  const set = new Set(dates);
  let streak = 0;
  for (let offset = 0; offset < 60; offset += 1) {
    const date = addDays(today, -offset);
    if (set.has(date)) streak += 1;
    else if (offset === 0) continue;
    else break;
  }
  return streak;
}

export const HABIT_ICONS = ["sparkles", "heart", "droplet", "sun", "moon", "leaf", "star", "smile"] as const;
export const HABIT_COLORS = ["#2c616d", "#c46b86", "#4f8fb8", "#7a6aa8", "#0eada8", "#d0894a", "#33664c", "#c45d78"];
