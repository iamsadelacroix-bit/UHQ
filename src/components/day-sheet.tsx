"use client";

import Link from "next/link";
import { Check, ChevronRight } from "lucide-react";
import { formatTime } from "@/lib/dates";
import { itemHref, type DayItem, type DaySchedule } from "@/lib/day";
import { Button, Modal } from "./ui";

function when(item: DayItem) {
  if (!item.start) return "Anytime";
  return item.end ? `${formatTime(item.start)} – ${formatTime(item.end)}` : formatTime(item.start);
}

/** The whole of today, opened from the card on the dashboard and closed back to it. */
export function DaySheet({ open, onClose, date, schedule, onToggleTask }: {
  open: boolean;
  onClose: () => void;
  date: string;
  schedule: DaySchedule;
  onToggleTask: (id: string) => void;
}) {
  const groups = [
    { title: "Happening now", items: schedule.now, tone: "now" },
    { title: "Later today", items: schedule.later, tone: "" },
    { title: "Anytime today", items: schedule.anytime, tone: "" },
    { title: "Earlier", items: schedule.earlier, tone: "past" },
  ].filter((group) => group.items.length);

  return (
    <Modal title="Your whole day" open={open} onClose={onClose} tapOutside>
      {groups.length ? groups.map((group) => (
        <section key={group.title} className={`day-group ${group.tone}`} aria-label={group.title}>
          <h3>{group.title}</h3>
          <ul>
            {group.items.map((item) => (
              <li key={`${item.kind}-${item.id}`} className="day-row">
                {item.kind === "task" ? (
                  <button type="button" className="check-hit" role="checkbox" aria-checked={item.done} aria-label={`Mark ${item.title} done`} onClick={() => onToggleTask(item.id)}>
                    <span className={`check-circle ${item.done ? "done" : ""}`}>{item.done ? <Check size={14} /> : null}</span>
                  </button>
                ) : <span className="day-dot" aria-hidden />}
                <Link href={itemHref(item.kind, item.id, date)} className="day-open">
                  <span className="min-w-0">
                    <span className={`day-title ${item.done ? "done" : ""}`}>{item.title}</span>
                    <span className="day-meta">{when(item)} · {item.place}</span>
                  </span>
                  <ChevronRight size={18} aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )) : <p>Nothing is planned for today yet.</p>}
      {groups.length && !schedule.now.length && !schedule.later.length ? <p className="mt-3 text-sm text-[var(--ink-muted)]">Nothing else is timed for today.</p> : null}
      <div className="mt-5 flex flex-wrap gap-2">
        <Button onClick={onClose}>Back to dashboard</Button>
        <Link href={`/planner?date=${date}`} className="pill-btn">Open planner</Link>
      </div>
    </Modal>
  );
}
