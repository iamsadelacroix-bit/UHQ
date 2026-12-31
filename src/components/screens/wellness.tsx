"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { addDays, formatTime } from "@/lib/dates";
import { useToday } from "@/lib/clock";
import { loggedAverage } from "@/lib/insights";
import { nowIso, uid } from "@/lib/ids";
import { useLife } from "@/lib/store";
import type { MealType } from "@/lib/types";
import { HeartPulse } from "lucide-react";
import { HabitEditor } from "../habits";
import { Button, Card, Empty, Field, PageTitle, Progress, Tabs, inputClass } from "../ui";

export function WellnessNav({ current }: { current: string }) {
  const items = [
    { id: "/wellness", label: "Check-in" },
    { id: "/wellness/meals", label: "Meals & water" },
    { id: "/wellness/history", label: "History" },
  ];
  return (
    <div className="seg-tabs mb-4">
      {items.map((item) => (
        <Link key={item.id} href={item.id} className={`seg-tab ${current === item.id ? "active" : ""}`}>{item.label}</Link>
      ))}
    </div>
  );
}

function Stepper({ label, value, onChange, step, max }: { label: string; value: string; onChange: (value: string) => void; step: number; max: number }) {
  const current = Number(value) || 0;
  return (
    <div>
      {label === "Sleep hours" ? null : <p className="mb-2 text-sm font-medium text-[var(--muted)]">{label}</p>}
      <div className="flex items-center gap-3">
        <button className="tap rounded-full border border-[var(--line)] px-3" aria-label={`Less ${label}`} onClick={() => onChange(String(Math.max(0, current - step)))}>−</button>
        <input className="w-16 bg-transparent text-center font-heading text-3xl" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
        {label === "Sleep hours" ? <span className="text-sm font-semibold">hrs</span> : null}
        <button className="tap rounded-full border border-[var(--line)] px-3" aria-label={`More ${label}`} onClick={() => onChange(String(Math.min(max, current + step)))}>+</button>
      </div>
    </div>
  );
}

export function CheckinScreen() {
  const { data, update } = useLife();
  const { today, clock } = useToday();
  const existing = data.checkins.find((item) => item.date === today);
  const [mood, setMood] = useState(existing?.mood ?? 3);
  const [energy, setEnergy] = useState(existing?.energy ?? 3);
  const [sleep, setSleep] = useState(String(existing?.sleep_hours ?? 7));
  const loggedWater = data.water_logs.filter((item) => item.date === today).reduce((sum, item) => sum + item.amount, 0);
  const [water, setWater] = useState(String(existing?.water ?? loggedWater));
  const [exercise, setExercise] = useState(String(existing?.exercise_min ?? 0));
  const [note, setNote] = useState(existing?.note ?? "");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [habitOpen, setHabitOpen] = useState(false);

  function save() {
    const sleepHours = Number(sleep);
    if (sleepHours < 0 || sleepHours > 24) return setError("Sleep must be between 0 and 24 hours.");
    update((draft) => {
      const current = draft.checkins.find((item) => item.date === today);
      const next = { id: current?.id ?? uid(), date: today, mood, energy, sleep_hours: sleepHours, water: Number(water) || 0, exercise_min: Number(exercise) || 0, note, extras: current?.extras ?? {}, updated_at: nowIso() };
      if (current) Object.assign(current, next);
      else draft.checkins.unshift(next);
    });
    setSaved(true);
    setError("");
  }

  const care = data.routines.filter((routine) => routine.area === "care");
  const meals = data.meals.filter((item) => item.date === today);

  return (
    <div className="hub-wellness page-enter grid gap-3">
      <PageTitle kicker="Daily rhythm" title="Wellness" subtitle={existing ? "Today's check-in is open to edit." : "How are you today?"} />
      <WellnessNav current="/wellness" />
      {!data.checkins.length && !data.settings.prefs.habits.length ? (
        <Empty
          icon={HeartPulse}
          title="Your wellness space is ready ✨ Add your first habit or class."
          action={<Button onClick={() => setHabitOpen(true)}>+ Add now</Button>}
        />
      ) : null}
      <HabitEditor open={habitOpen} onClose={() => setHabitOpen(false)} />
      <div className="care-banner">
        <div>
          <p className="text-[11px] font-bold tracking-[0.08em]">THIS WEEK’S CARE</p>
          <p className="text-sm font-semibold">{care.length ? care.map((routine) => routine.title).join(" · ") : "Add a care routine in Home & Life."}</p>
        </div>
        <span className="mini-badge sage">{loggedWater}/{data.settings.water_goal} water</span>
      </div>
      <section className="stat-card grid gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-xl">How are you feeling?</h2>
          <span className="mini-badge sage">{["", "Low", "Tired", "Okay", "Calm", "Radiant"][mood]} · {mood}/5</span>
        </div>
        <Scale label="Mood" value={mood} onChange={setMood} />
        <Scale label="Energy" value={energy} onChange={setEnergy} />
      </section>
      <div className="well-pair">
        <section className="hydro">
          <p className="text-sm font-semibold">Hydration</p>
          <p className="font-heading text-3xl">{loggedWater} <span className="text-sm font-semibold opacity-75">/ {data.settings.water_goal} {data.settings.water_unit}</span></p>
          <div className="bar-track my-2"><div className="bar-fill" style={{ width: `${Math.min(100, (loggedWater / Math.max(1, data.settings.water_goal)) * 100)}%`, background: "#215794" }} /></div>
          <button type="button" className="hydro-add" onClick={() => {
            update((draft) => { draft.water_logs.push({ id: uid(), date: today, time: clock, amount: 1, updated_at: nowIso() }); });
            setWater(String((Number(water) || 0) + 1));
          }}>+1 Glass</button>
        </section>
        <section className="sleepc">
          <p className="text-sm font-semibold">Sleep</p>
          <Stepper label="Sleep hours" value={sleep} onChange={setSleep} step={0.5} max={24} />
        </section>
      </div>
      <section className="stat-card move-row">
        <div>
          <p className="text-sm font-bold">Movement · {exercise || 0} min</p>
          <p className="text-xs text-[var(--ink-muted)]">Saved with today’s check-in.</p>
        </div>
        <Button onClick={save}>Save check-in</Button>
      </section>
      <section className="desk-panel baby">
        <div className="flex justify-between"><h2 className="font-heading text-lg">Meals today</h2><span className="text-xs font-semibold">{meals.length} logged</span></div>
        <p className="mt-1 text-sm">{meals.length ? meals.map((meal) => meal.type[0].toUpperCase() + meal.type.slice(1)).join(" · ") : "Meals will show up here when you log one."}</p>
      </section>
      <Card className="grid gap-4">
        <Stepper label="Water" value={water} onChange={setWater} step={1} max={30} />
        <Stepper label="Exercise minutes" value={exercise} onChange={setExercise} step={5} max={300} />
        <Field label="Note"><textarea className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
        {saved ? <p className="text-sm">Saved.</p> : null}
      </Card>
    </div>
  );
}

function MoodFace({ level }: { level: number }) {
  const mouth = level <= 2 ? "M8 16c1.4-1.6 6.6-1.6 8 0" : level === 3 ? "M8 15.5h8" : "M8 14.5c1.6 2 6.4 2 8 0";
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <circle cx="9" cy="10" r="0.8" fill="currentColor" stroke="none" />
      <circle cx="15" cy="10" r="0.8" fill="currentColor" stroke="none" />
      <path d={mouth} />
    </svg>
  );
}

function Scale({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <div>
      <p className="mb-2 text-sm font-medium text-[var(--muted)]">{label}</p>
      <div className="flex gap-2">
        {[1, 2, 3, 4, 5].map((item) => (
          <button key={item} className={label === "Mood" ? `mood-face ${value === item ? "on" : ""}` : `energy-step ${value === item ? "on" : ""}`} onClick={() => onChange(item)} aria-label={`${label} ${item}`}>
            {label === "Mood" ? <MoodFace level={item} /> : null}
            <span aria-hidden>{label === "Mood" ? ["", "Low", "Tired", "Okay", "Calm", "Radiant"][item] : item}</span>
            <span className="sr-only">{item}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function MealsScreen() {
  const { data, update } = useLife();
  const { today, clock } = useToday();
  const [text, setText] = useState("");
  const [type, setType] = useState<MealType>("lunch");
  const water = data.water_logs.filter((item) => item.date === today).reduce((sum, item) => sum + item.amount, 0);
  const meals = data.meals.filter((item) => item.date === today);
  const [undoWater, setUndoWater] = useState<string | null>(null);

  return (
    <div>
      <PageTitle title="Meals & hydration" subtitle="No calorie counting." />
      <WellnessNav current="/wellness/meals" />
      <Card>
        <h2 className="font-heading text-xl">Water</h2>
        <p className="mt-1 text-sm">{water} of {data.settings.water_goal} {data.settings.water_unit}</p>
        <div className="mt-2"><Progress value={(water / Math.max(1, data.settings.water_goal)) * 100} /></div>
        <div className="mt-3 flex gap-2">
          <Button onClick={() => {
            const id = uid();
            update((draft) => draft.water_logs.push({ id, date: today, time: clock, amount: 1, updated_at: nowIso() }));
            setUndoWater(id);
          }}>+ Glass</Button>
          <Button variant="soft" onClick={() => update((draft) => draft.water_logs.push({ id: uid(), date: today, time: clock, amount: 2, updated_at: nowIso() }))}>+ Bottle</Button>
          {undoWater ? <Button variant="ghost" onClick={() => { update((draft) => { draft.water_logs = draft.water_logs.filter((item) => item.id !== undoWater); }); setUndoWater(null); }}>Undo</Button> : null}
        </div>
      </Card>
      <Card className="mt-4 grid gap-2">
        <Field label="Meal type">
          <select className={inputClass} value={type} onChange={(e) => setType(e.target.value as MealType)}>
            <option value="breakfast">Breakfast</option><option value="lunch">Lunch</option><option value="dinner">Dinner</option><option value="snack">Snack</option>
          </select>
        </Field>
        <Field label="What you ate"><input id="meal-what" className={inputClass} value={text} onChange={(e) => setText(e.target.value)} /></Field>
        <Button onClick={() => {
          if (!text.trim()) return;
          update((draft) => draft.meals.unshift({ id: uid(), date: today, time: clock, type, description: text.trim(), favorite_id: null, updated_at: nowIso() }));
          setText("");
        }}>Log meal</Button>
        <div className="flex flex-wrap gap-2">
          {data.meal_favorites.map((fav) => (
            <button key={fav.id} className="rounded-full border border-[var(--line)] px-3 py-2 text-sm" onClick={() => update((draft) => draft.meals.unshift({ id: uid(), date: today, time: clock, type: fav.type, description: fav.description, favorite_id: fav.id, updated_at: nowIso() }))}>{fav.description}</button>
          ))}
        </div>
      </Card>
      {!meals.length ? <div className="mt-4"><Empty icon={HeartPulse} title="Today’s meals are a fresh page ✨ Log breakfast, lunch, or a snack whenever you like." action={<Button onClick={() => document.getElementById("meal-what")?.focus()}>+ Add now</Button>} /></div> : (
        <Card className="mt-4">
          {meals.map((meal) => (
            <div key={meal.id} className="mt-2 flex justify-between text-sm">
              <span>{formatTime(meal.time)} · {meal.type} · {meal.description}</span>
              <button className="text-[var(--brand)]" onClick={() => update((draft) => { draft.meals = draft.meals.filter((item) => item.id !== meal.id); })}>Delete</button>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

export function HistoryScreen() {
  const { data } = useLife();
  const [range, setRange] = useState(7);
  const { today } = useToday();
  const days = useMemo(() => Array.from({ length: range }, (_, i) => addDays(today, -(range - 1 - i))), [range, today]);
  const checkins = data.checkins.filter((item) => days.includes(item.date));
  const metrics = [
    { key: "sleep_hours" as const, label: "Sleep" },
    { key: "mood" as const, label: "Mood" },
    { key: "energy" as const, label: "Energy" },
    { key: "water" as const, label: "Water" },
    { key: "exercise_min" as const, label: "Exercise" },
  ];

  return (
    <div>
      <PageTitle title="History & charts" />
      <WellnessNav current="/wellness/history" />
      <Tabs value={String(range)} onChange={(id) => setRange(Number(id))} items={[{ id: "7", label: "7 days" }, { id: "14", label: "14 days" }, { id: "30", label: "30 days" }, { id: "60", label: "60 days" }]} />
      {!checkins.length ? <Empty icon={HeartPulse} title="Your first check-in starts the picture ✨ Come back after a few days and the trends will be waiting." action={<Link href="/wellness"><Button>+ Add now</Button></Link>} /> : null}
      <div className="grid gap-3 md:grid-cols-2">
        {metrics.map((metric) => {
          const avg = loggedAverage(checkins, metric.key);
          const max = Math.max(1, ...checkins.map((item) => item[metric.key]));
          return (
            <Card key={metric.key}>
              <h2 className="font-heading text-xl">{metric.label}</h2>
              <p className="text-sm text-[var(--muted)]">{avg.value == null ? "No data yet" : `Average ${avg.value.toFixed(1)} based on ${avg.n} days`}</p>
              <svg className="mt-3 h-32 w-full" viewBox={`0 0 ${Math.max(days.length, 1) * 12} 88`} role="img" aria-label={`${metric.label} over ${range} days`}>
                <defs>
                  <linearGradient id={`well-${metric.key}`} x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="var(--primary-600)" />
                    <stop offset="100%" stopColor="var(--primary-200)" />
                  </linearGradient>
                </defs>
                {days.map((day, index) => {
                  const item = data.checkins.find((row) => row.date === day);
                  const logged = data.water_logs.filter((row) => row.date === day).reduce((sum, row) => sum + row.amount, 0);
                  const value = metric.key === "water" ? (logged || item?.water || null) : item ? item[metric.key] : null;
                  const height = value == null ? 0 : Math.max(4, (value / max) * 68);
                  return <rect key={day} x={index * 12 + 2} y={76 - height} width="8" height={height || 2} rx="3" fill={value == null ? "var(--background-200)" : `url(#well-${metric.key})`} />;
                })}
              </svg>
            </Card>
          );
        })}
      </div>
      <Card className="mt-4">
        <h2 className="font-heading text-xl">Check-in calendar</h2>
        <div className="mt-3 grid grid-cols-7 gap-1">
          {days.map((day) => {
            const logged = data.checkins.some((item) => item.date === day);
            return <div key={day} className={`rounded-lg p-2 text-center text-xs ${logged ? "bg-[var(--secondary-200)]" : "bg-[var(--background-100)]"}`}>{day.slice(8)}</div>;
          })}
        </div>
      </Card>
      <Card className="mt-4">
        <h2 className="font-heading text-xl">History</h2>
        {checkins.slice().reverse().map((item) => <p key={item.id} className="mt-2 text-sm">{item.date}: mood {item.mood}, sleep {item.sleep_hours}h</p>)}
      </Card>
    </div>
  );
}
