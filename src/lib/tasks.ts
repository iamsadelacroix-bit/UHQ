import { nextRepeatDate } from "./dates";
import { nowIso, uid } from "./ids";
import type { LifeData, Task } from "./types";

/**
 * Ticks or unticks a task the same way on every screen. Finishing a repeating task adds the next one;
 * unticking it takes that next one away again.
 */
export function toggleTask(draft: LifeData, id: string, today: string) {
  const item = draft.tasks.find((row) => row.id === id);
  if (!item) return;
  item.done = !item.done;
  item.completed_at = item.done ? nowIso() : null;
  item.updated_at = nowIso();
  if (item.repeat_rule === "none") return;
  const next = nextAfter(item, today);
  const twin = draft.tasks.find((row) => row.id !== id && !row.done && row.title === item.title && row.repeat_rule === item.repeat_rule && row.date === next);
  if (item.done && !twin) {
    draft.tasks.unshift({ ...item, id: uid(), date: next, due_date: next, done: false, completed_at: null, priority_rank: null });
  } else if (!item.done && twin) {
    draft.tasks = draft.tasks.filter((row) => row.id !== twin.id);
  }
}

/** The next turn of a repeating task, never in the past even when this one was finished late. */
export function nextAfter(task: Pick<Task, "date" | "due_date" | "repeat_rule">, today: string): string {
  const rule = task.repeat_rule === "none" ? "daily" : task.repeat_rule;
  let next = nextRepeatDate(task.date ?? task.due_date ?? today, rule);
  while (next < today) next = nextRepeatDate(next, rule);
  return next;
}
