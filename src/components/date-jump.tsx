"use client";

import { useEffect, useRef, useState } from "react";
import { useToday } from "@/lib/clock";
import { daysInMonth } from "@/lib/dates";

const AHEAD = 30;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function yearsAround(year: number, now: number): number[] {
  const first = Math.min(now - 2, year);
  const last = Math.max(now + AHEAD, year);
  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}

/** Every year in one swipeable row, so next year is in plain sight. */
export function YearRow({ year, onPick }: { year: number; onPick: (year: number) => void }) {
  const { today } = useToday();
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = row.current;
    const active = box?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (box && active) box.scrollLeft += active.getBoundingClientRect().left - box.getBoundingClientRect().left - (box.clientWidth - active.offsetWidth) / 2;
  }, [year]);
  return (
    <div ref={row} className="seg-tabs mb-3" role="group" aria-label="Year">
      {yearsAround(year, Number(today.slice(0, 4))).map((item) => (
        <button key={item} type="button" aria-pressed={item === year} className={`seg-tab ${item === year ? "active" : ""}`} onClick={() => onPick(item)}>{item}</button>
      ))}
    </div>
  );
}

/** Goes straight to any month and year, keeping the same day where that month has one. */
export function MonthJump({ date, onPick }: { date: string; onPick: (date: string) => void }) {
  const { today } = useToday();
  // The page can take a moment to follow, and a second pick has to build on the first.
  const [pick, setPick] = useState({ from: date, to: date });
  const [year, month, day] = (pick.from === date ? pick.to : date).split("-").map(Number);
  function go(nextYear: number, nextMonth: number) {
    const to = `${nextYear}-${String(nextMonth).padStart(2, "0")}-${String(Math.min(day, daysInMonth(nextYear, nextMonth))).padStart(2, "0")}`;
    setPick({ from: date, to });
    onPick(to);
  }
  return (
    <div className="date-jump">
      <select aria-label="Month" value={month} onChange={(event) => go(year, Number(event.target.value))}>
        {MONTHS.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
      </select>
      <select aria-label="Year" value={year} onChange={(event) => go(Number(event.target.value), month)}>
        {yearsAround(year, Number(today.slice(0, 4))).map((item) => <option key={item} value={item}>{item}</option>)}
      </select>
    </div>
  );
}
