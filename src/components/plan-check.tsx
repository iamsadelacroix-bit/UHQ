"use client";

import { Check } from "lucide-react";
import { useToday } from "@/lib/clock";
import { formatTime } from "@/lib/dates";
import { toggleItem, type DayItem } from "@/lib/day";
import { useLife } from "@/lib/store";

/** The check circle for anything on a day. Tapping it here checks it off on every screen. */
export function PlanCheck({ item, className = "check-hit" }: { item: Pick<DayItem, "kind" | "id" | "title" | "done">; className?: string }) {
  const { update } = useLife();
  const { today } = useToday();
  return (
    <button type="button" role="checkbox" aria-checked={item.done} aria-label={`Mark ${item.title} done`} className={className} onClick={() => update((draft) => toggleItem(draft, item.kind, item.id, today))}>
      <span className={`check-circle ${item.done ? "done" : ""}`}>{item.done ? <Check size={14} /> : null}</span>
    </button>
  );
}

export function planTime(item: Pick<DayItem, "start" | "end" | "kind">) {
  if (!item.start) return item.kind === "task" ? "Anytime" : "All day";
  return item.end ? `${formatTime(item.start)} – ${formatTime(item.end)}` : formatTime(item.start);
}
