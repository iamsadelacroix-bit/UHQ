import { uid } from "./ids";
import { saveRoutine } from "./routines";
import type { Habit, LifeData } from "./types";

export interface StarterPack {
  id: string;
  name: string;
  line: string;
  habits: Omit<Habit, "id">[];
  morning: string[];
}

const daily = (name: string, icon: string, color: string, goal = 1, unit = "time"): Omit<Habit, "id"> => ({ name, icon, color, goal, period: "day", unit });
const weekly = (name: string, icon: string, color: string, goal: number): Omit<Habit, "id"> => ({ name, icon, color, goal, period: "week", unit: "times" });

export const STARTER_PACKS: StarterPack[] = [
  {
    id: "busy", name: "Busy Professional", line: "Clear mornings and a real end to the workday.",
    habits: [daily("Plan my top 3", "star", "#2c616d"), daily("Step away for lunch", "leaf", "#33664c"), daily("Log off on time", "moon", "#7a6aa8")],
    morning: ["Drink a glass of water", "Look over today’s plan", "Pick my top 3", "Pack my bag"],
  },
  {
    id: "wellness", name: "Wellness Reset", line: "Small, kind things for your body and mind.",
    habits: [daily("Move for 20 minutes", "heart", "#c46b86"), daily("In bed by 10:30", "moon", "#7a6aa8"), daily("Quiet time", "sun", "#d0894a")],
    morning: ["Drink a glass of water", "Stretch for five minutes", "Eat breakfast", "Step outside"],
  },
  {
    id: "budget", name: "Budget Focus", line: "Know what you have before you spend it.",
    habits: [daily("Check safe to spend", "sparkles", "#0eada8"), daily("Log what I spent", "star", "#2c616d"), weekly("No-spend days", "leaf", "#33664c", 3)],
    morning: ["Make coffee at home", "Check safe to spend", "Pack lunch"],
  },
];

/** Adds the pack's habits and morning routine. Anything already there with the same name is left alone. */
export function applyPack(draft: LifeData, id: string) {
  const pack = STARTER_PACKS.find((item) => item.id === id);
  if (!pack) return;
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.toLowerCase();
  for (const habit of pack.habits) {
    if (!draft.settings.prefs.habits.some((item) => same(item.name, habit.name))) draft.settings.prefs.habits.push({ id: uid(), ...habit });
  }
  if (!draft.routines.some((item) => same(item.title, "Morning routine"))) {
    saveRoutine(draft, { title: "Morning routine", area: "care", cadence: "daily", weekdays: [], steps: pack.morning.map((title) => ({ title })) });
  }
}
