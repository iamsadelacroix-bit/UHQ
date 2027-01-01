"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { itemHref, type DaySchedule } from "@/lib/day";
import { PlanCheck, planTime } from "./plan-check";
import { Button, Modal } from "./ui";

/** The whole of today, opened from the card on the dashboard and closed back to it. */
export function DaySheet({ open, onClose, date, schedule }: {
  open: boolean;
  onClose: () => void;
  date: string;
  schedule: DaySchedule;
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
                <PlanCheck item={item} />
                <Link href={itemHref(item.kind, item.id, date)} className="day-open">
                  <span className="min-w-0">
                    <span className={`day-title ${item.done || item.missed ? "done" : ""}`}>{item.title}</span>
                    <span className="day-meta">{item.missed ? "Didn’t happen" : planTime(item)} · {item.place}</span>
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
