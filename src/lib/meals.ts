import type { MealType } from "./types";

export function mealTypeForClock(clock: string): MealType {
  const hour = Number(clock.slice(0, 2));
  if (!Number.isFinite(hour)) return "lunch";
  if (hour < 11) return "breakfast";
  if (hour < 15) return "lunch";
  if (hour < 17) return "snack";
  if (hour < 21) return "dinner";
  return "snack";
}
