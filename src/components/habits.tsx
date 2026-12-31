"use client";

import { Droplet, Heart, Leaf, Moon, Smile, Sparkles, Star, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { todayISO } from "@/lib/dates";
import { useClock } from "@/lib/clock";
import { HABIT_COLORS, HABIT_ICONS, habitStreak, habitValue } from "@/lib/habits";
import { nowIso, uid } from "@/lib/ids";
import { useLife } from "@/lib/store";
import type { Habit } from "@/lib/types";
import { applyPack } from "@/lib/starter-packs";
import { StarterPacks } from "./starter-packs";
import { Button, Celebrate, Field, Modal, Ring, inputClass } from "./ui";

const ICONS = { sparkles: Sparkles, heart: Heart, droplet: Droplet, sun: Sun, moon: Moon, leaf: Leaf, star: Star, smile: Smile };

export function HabitIcon({ name, size = 18 }: { name: string; size?: number }) {
  const Icon = ICONS[name as keyof typeof ICONS] ?? Sparkles;
  return <Icon size={size} aria-hidden />;
}

export function HabitTiles({ onCelebrate, onUndo }: { onCelebrate?: (text: string) => void; onUndo?: (label: string, restore: () => void) => void }) {
  const { data, update } = useLife();
  const { now, zone } = useClock();
  const today = todayISO(now, zone);
  const [open, setOpen] = useState(false);
  const [cheer, setCheer] = useState("");
  const [localUndo, setLocalUndo] = useState<{ label: string; restore: () => void } | null>(null);
  const habits = data.settings.prefs.habits;

  useEffect(() => {
    if (!cheer) return;
    const timer = window.setTimeout(() => setCheer(""), 1800);
    return () => window.clearTimeout(timer);
  }, [cheer]);

  useEffect(() => {
    if (!localUndo) return;
    const timer = window.setTimeout(() => setLocalUndo(null), 5000);
    return () => window.clearTimeout(timer);
  }, [localUndo]);

  function announce(label: string, restore: () => void) {
    if (onUndo) onUndo(label, restore);
    else setLocalUndo({ label, restore });
  }

  function todayValue(habit: Habit) {
    return data.settings.prefs.habitLogs.find((log) => log.habit_id === habit.id && log.date === today)?.value ?? 0;
  }

  function tap(habit: Habit) {
    const before = data.settings.prefs.habitLogs.find((log) => log.habit_id === habit.id && log.date === today);
    const snapshot = before ? { ...before } : null;
    update((draft) => {
      const current = habitValue(draft.settings.prefs.habitLogs, habit.id, today, habit.period, draft.settings.week_start);
      const existing = draft.settings.prefs.habitLogs.find((log) => log.habit_id === habit.id && log.date === today);
      if (existing) existing.value += 1;
      else draft.settings.prefs.habitLogs.push({ id: uid(), habit_id: habit.id, date: today, value: 1, updated_at: nowIso() });
      if (current < habit.goal && current + 1 >= habit.goal) {
        const text = `${habit.name} is done. Nice.`;
        setCheer(text);
        onCelebrate?.(text);
      }
    });
    announce(`${habit.name} logged`, () => {
      update((draft) => {
        if (snapshot) {
          const existing = draft.settings.prefs.habitLogs.find((log) => log.id === snapshot.id);
          if (existing) existing.value = snapshot.value;
          else draft.settings.prefs.habitLogs.push(snapshot);
        } else {
          draft.settings.prefs.habitLogs = draft.settings.prefs.habitLogs.filter((log) => !(log.habit_id === habit.id && log.date === today));
        }
      });
    });
  }

  function untap(habit: Habit) {
    const existing = data.settings.prefs.habitLogs.find((log) => log.habit_id === habit.id && log.date === today);
    if (!existing || existing.value <= 0) return;
    const snapshot = { ...existing };
    update((draft) => {
      const row = draft.settings.prefs.habitLogs.find((log) => log.id === existing.id);
      if (!row) return;
      row.value = Math.max(0, row.value - 1);
      if (row.value === 0) draft.settings.prefs.habitLogs = draft.settings.prefs.habitLogs.filter((log) => log.id !== row.id);
    });
    announce(`${habit.name} updated`, () => {
      update((draft) => {
        const row = draft.settings.prefs.habitLogs.find((log) => log.id === snapshot.id);
        if (row) row.value = snapshot.value;
        else draft.settings.prefs.habitLogs.push(snapshot);
      });
    });
  }

  return (
    <div>
      <Celebrate show={Boolean(cheer)} text={cheer} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {habits.map((habit) => {
          const value = habitValue(data.settings.prefs.habitLogs, habit.id, today, habit.period, data.settings.week_start);
          const pct = habit.goal ? (value / habit.goal) * 100 : 0;
          const streak = habitStreak(data.settings.prefs.habitLogs, habit, today);
          const loggedToday = todayValue(habit);
          return (
            <div
              key={habit.id}
              className="stat-tile text-left"
              style={{ background: `color-mix(in srgb, ${habit.color} 14%, var(--surface))` }}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="icon-chip" style={{ background: `color-mix(in srgb, ${habit.color} 22%, white)`, color: habit.color }}>
                  <HabitIcon name={habit.icon} />
                </span>
                <Ring value={pct} size={42} label={`${habit.name} ${value} of ${habit.goal}`} />
              </div>
              <p className="mt-3 text-sm font-medium">{habit.name}</p>
              <p className="text-xs text-[var(--muted)]">{value} of {habit.goal} {habit.unit}{streak > 1 ? ` · ${streak} days in a row` : ""}</p>
              <div className="habit-steps">
                <button type="button" className="log-step press" aria-label={`Remove one from ${habit.name}`} disabled={loggedToday <= 0} onClick={() => untap(habit)}>−</button>
                <button type="button" className="log-step press" aria-label={`Log ${habit.name}`} onClick={() => tap(habit)}>+</button>
              </div>
            </div>
          );
        })}
        <button className="stat-tile press grid place-items-center text-sm font-medium text-[var(--brand)]" onClick={() => setOpen(true)}>
          Add a habit
        </button>
      </div>
      {habits.length ? null : (
        <div className="mt-3 grid gap-2">
          <p className="text-sm font-semibold">Or start with a ready-made set</p>
          <StarterPacks onPick={(id) => update((draft) => applyPack(draft, id))} />
        </div>
      )}
      <HabitEditor open={open} onClose={() => setOpen(false)} />
      {localUndo ? <div className="lhq-toast" role="status"><span>{localUndo.label}</span><button type="button" onClick={() => { localUndo.restore(); setLocalUndo(null); }}>Undo</button></div> : null}
    </div>
  );
}

export function HabitEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { update } = useLife();
  const [name, setName] = useState("Showers this week");
  const [icon, setIcon] = useState("droplet");
  const [color, setColor] = useState(HABIT_COLORS[2]);
  const [goal, setGoal] = useState("5");
  const [period, setPeriod] = useState<Habit["period"]>("week");

  return (
    <Modal title="New habit" open={open} onClose={onClose}>
      <div className="grid gap-3">
        <Field label="Name"><input className={inputClass} value={name} onChange={(event) => setName(event.target.value)} /></Field>
        <div>
          <p className="mb-2 text-sm font-medium text-[var(--muted)]">Icon</p>
          <div className="flex flex-wrap gap-2">
            {HABIT_ICONS.map((item) => (
              <button key={item} className={`tap press grid h-11 w-11 place-items-center rounded-2xl ${icon === item ? "chip-on" : "border border-[var(--line)]"}`} aria-label={item} onClick={() => setIcon(item)}>
                <HabitIcon name={item} />
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-sm font-medium text-[var(--muted)]">Color</p>
          <div className="flex flex-wrap gap-2">
            {HABIT_COLORS.map((item) => (
              <button key={item} className="tap h-11 w-11 rounded-full border-2" style={{ background: item, borderColor: color === item ? "var(--ink)" : "transparent" }} aria-label={item} onClick={() => setColor(item)} />
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Goal"><input className={inputClass} type="number" min={1} value={goal} onChange={(event) => setGoal(event.target.value)} /></Field>
          <Field label="Resets">
            <select className={inputClass} value={period} onChange={(event) => setPeriod(event.target.value as Habit["period"])}>
              <option value="day">Each day</option>
              <option value="week">Each week</option>
            </select>
          </Field>
        </div>
        <Button onClick={() => {
          if (!name.trim()) return;
          update((draft) => {
            draft.settings.prefs.habits.push({
              id: uid(),
              name: name.trim(),
              icon,
              color,
              goal: Math.max(1, Number(goal) || 1),
              period,
              unit: period === "week" ? "times" : "time",
            });
          });
          onClose();
        }}>Save habit</Button>
      </div>
    </Modal>
  );
}
