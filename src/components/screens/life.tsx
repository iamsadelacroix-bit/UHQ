"use client";

import Link from "next/link";
import { shrinkImage } from "@/lib/shrink-image";
import { useSearchParams } from "next/navigation";
import { CalendarDays, Flower2, Home, MapPin, Sparkles, Star } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { addDays, formatShort, formatTime, minutesUntil } from "@/lib/dates";
import { useToday } from "@/lib/clock";
import { apiSend } from "@/lib/api-client";
import { nowIso, uid } from "@/lib/ids";
import { beautyDueSoon, beautyOccurrences, headsUp, mapsUrl, nextBeautyDate, routineDueOn, routinePeriod } from "@/lib/life";
import { defaultDesign, starterThemes } from "@/lib/prefs";
import { useLife } from "@/lib/store";
import type { Appointment, BeautyItem, DesignSettings } from "@/lib/types";
import { HubPage } from "../hub-page";
import { Button, Card, Celebrate, Empty, Field, Modal, Pill, inputClass } from "../ui";
import { COACH_DISCLAIMER, CRISIS_REPLY, coachSafetyReply } from "@/lib/coach-safety";

export function AppointmentsScreen() {
  const { data } = useLife();
  const { today, clock } = useToday();
  const focus = useSearchParams().get("item") ?? "";
  const [editing, setEditing] = useState<Appointment | null | "new">(null);
  const [focusClosed, setFocusClosed] = useState(false);
  const upcoming = data.appointments.filter((item) => item.date >= today).sort((a, b) => `${a.date}${a.start ?? ""}`.localeCompare(`${b.date}${b.start ?? ""}`));
  const past = data.appointments.filter((item) => item.date < today);
  const [filter, setFilter] = useState("All");
  const kinds = ["All", ...Array.from(new Set(upcoming.map((item) => item.kind)))];
  const shown = filter === "All" ? upcoming : upcoming.filter((item) => item.kind === filter);
  const next = upcoming[0];
  const wait = next?.date === today ? minutesUntil(next.start, clock) : null;
  const waitLabel = next?.date === today
    ? wait == null ? "Today" : wait <= 0 ? "Happening now" : wait < 60 ? `In ${wait} min · Today` : `In ${Math.floor(wait / 60)} hour${Math.floor(wait / 60) === 1 ? "" : "s"} · Today`
    : next ? formatShort(next.date) : "";

  const focusedAppointment = focus ? data.appointments.find((row) => row.id === focus) ?? null : null;
  const openAppointment = editing ?? (focusClosed ? null : focusedAppointment);

  useEffect(() => {
    if (!focus) return;
    document.getElementById(`appt-${focus}`)?.scrollIntoView({ block: "center" });
  }, [focus]);

  return (
    <>
      <HubPage
        pageId="appointments"
        title="Appointments"
        heading="Appointments"
        subtitle={`${upcoming.length} upcoming`}
        action={<button className="icon-btn primary" aria-label="Add" onClick={() => setEditing("new")}>+</button>}
        sections={[
          { id: "upcoming", title: "Upcoming", span: "full", node: (
            <div className="grid gap-3">
              {next ? (
                <section className="appt-hero">
                  <div className="flex justify-between text-xs font-bold"><span className="hero-pill">{waitLabel}</span><span>{next.kind}</span></div>
                  <h2 className="font-heading">{next.title}</h2>
                  <p className="mt-1 text-sm font-semibold">{[next.place, next.address].filter(Boolean).join(" · ") || "Place not set"}</p>
                  <div className="hero-foot">
                    <span>{next.notes || (next.date === today ? "Today" : formatShort(next.date))}</span>
                    <span className="num">{next.start ? formatTime(next.start) : "Time not set"}{next.end ? ` – ${formatTime(next.end)}` : ""}</span>
                  </div>
                </section>
              ) : null}
              <div className="filter-row">
                {kinds.map((kind) => <button key={kind} className={`soft-chip ${filter === kind ? "on" : ""}`} onClick={() => setFilter(kind)}>{kind === "All" ? `All (${upcoming.length})` : kind}</button>)}
              </div>
              <p className="screen-kicker">Next two weeks</p>
              {shown.length ? shown.map((item) => <AppointmentCard key={item.id} item={item} highlighted={focus === item.id} onEdit={() => { setFocusClosed(false); setEditing(item); }} />) : <Empty icon={CalendarDays} title="Your calendar has room for the next good plan ✨ Add an appointment when you are ready." action={<Button onClick={() => setEditing("new")}>+ Add now</Button>} />}
            </div>
          ) },
          { id: "past", title: "Earlier", span: "full", node: <Card>{past.length ? <div className="grid gap-2">{past.map((item) => <p key={item.id} className="text-sm text-[var(--muted)]">{formatShort(item.date)} · {item.title}</p>)}</div> : <p className="text-sm text-[var(--muted)]">Nothing earlier.</p>}</Card> },
        ]}
      />
      {openAppointment ? <AppointmentEditor item={openAppointment === "new" ? null : openAppointment} onClose={() => { setEditing(null); setFocusClosed(true); }} /> : null}
    </>
  );
}

function AppointmentCard({ item, onEdit, highlighted = false }: { item: Appointment; onEdit: () => void; highlighted?: boolean }) {
  const day = item.date.slice(8);
  const month = formatShort(item.date).split(" ")[0];
  const tone = item.kind === "Beauty" ? "coral" : item.kind === "Medical" ? "sky" : item.kind === "Work" ? "gold" : "sage";
  return (
    <article id={`appt-${item.id}`} className={`appt-row ${highlighted ? "is-target" : ""}`}>
      <div className={`date-badge ${tone}`}>
        <span>{month}</span>
        <b>{day}</b>
      </div>
      <button type="button" className="min-w-0 text-left" onClick={onEdit}>
        <h2 className="text-[15px] font-bold leading-tight">{item.title}</h2>
        <p className="text-xs text-[var(--ink-muted)]">{formatTime(item.start)} · {[item.provider, item.place].filter(Boolean).join(" · ") || "No place yet"}</p>
        <div className="mt-1 flex flex-wrap gap-1">
          <Pill>{item.kind}</Pill>
          {item.notes ? <Pill tone="soft">{item.notes}</Pill> : null}
        </div>
        {item.address ? (
          <a className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[var(--brand)]" href={mapsUrl(item.address)} onClick={(event) => event.stopPropagation()}>
            <MapPin size={12} /> {item.address}
          </a>
        ) : null}
      </button>
      <button type="button" className="appt-more" aria-label={`Edit ${item.title}`} onClick={onEdit}>›</button>
    </article>
  );
}

function AppointmentEditor({ item, onClose }: { item: Appointment | null; onClose: () => void }) {
  const { data, update } = useLife();
  const { today } = useToday();
  const [form, setForm] = useState<Appointment>(item ?? {
    id: uid(), title: "", kind: data.settings.prefs.appointmentTypes[0] ?? "Personal", date: today, start: "10:00", end: "11:00",
    provider: "", place: "", address: "", phone: "", notes: "", reminder_min: 30, updated_at: nowIso(),
  });
  function set<K extends keyof Appointment>(key: K, value: Appointment[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }
  return (
    <Modal title={item ? "Edit appointment" : "Add appointment"} open onClose={onClose}>
      <div className="grid gap-3">
        <Field label="Title"><input className={inputClass} value={form.title} onChange={(e) => set("title", e.target.value)} /></Field>
        <Field label="Type">
          <select className={inputClass} value={form.kind} onChange={(e) => set("kind", e.target.value)}>
            {data.settings.prefs.appointmentTypes.map((kind) => <option key={kind}>{kind}</option>)}
          </select>
        </Field>
        <Field label="Date"><input className={inputClass} type="date" value={form.date} onChange={(e) => set("date", e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Start"><input className={inputClass} type="time" value={form.start ?? ""} onChange={(e) => set("start", e.target.value)} /></Field>
          <Field label="End"><input className={inputClass} type="time" value={form.end ?? ""} onChange={(e) => set("end", e.target.value)} /></Field>
        </div>
        <Field label="Provider"><input className={inputClass} value={form.provider} onChange={(e) => set("provider", e.target.value)} /></Field>
        <Field label="Place"><input className={inputClass} value={form.place} onChange={(e) => set("place", e.target.value)} /></Field>
        <Field label="Address"><input className={inputClass} value={form.address} onChange={(e) => set("address", e.target.value)} /></Field>
        <Field label="Phone"><input className={inputClass} value={form.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
        <Field label="Reminder minutes"><input className={inputClass} type="number" value={form.reminder_min ?? 0} onChange={(e) => set("reminder_min", Number(e.target.value))} /></Field>
        <Field label="Notes"><textarea className={inputClass} value={form.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
        <Button onClick={() => {
          if (!form.title.trim()) return;
          update((draft) => {
            const next = { ...form, title: form.title.trim(), updated_at: nowIso() };
            const index = draft.appointments.findIndex((row) => row.id === next.id);
            if (index >= 0) draft.appointments[index] = next;
            else draft.appointments.unshift(next);
          });
          onClose();
        }}>Save</Button>
        {item ? <Button variant="ghost" onClick={() => {
          update((draft) => { draft.appointments = draft.appointments.filter((row) => row.id !== item.id); });
          onClose();
        }}>Delete</Button> : null}
      </div>
    </Modal>
  );
}

export function HomeScreen() {
  const { data, update } = useLife();
  const { today } = useToday();
  const due = data.routines.filter((routine) => routineDueOn(routine, today));
  const [cheer, setCheer] = useState("");
  useEffect(() => {
    if (!cheer) return;
    const timer = window.setTimeout(() => setCheer(""), 1800);
    return () => window.clearTimeout(timer);
  }, [cheer]);

  function toggle(routineId: string, itemId: string) {
    const routine = data.routines.find((item) => item.id === routineId);
    if (!routine) return;
    const period = routinePeriod(routine, today, data.settings.week_start);
    if (!period) return;
    update((draft) => {
      const existing = draft.routine_checks.find((row) => row.routine_id === routineId && row.item_id === itemId && row.period === period);
      if (existing) existing.done = !existing.done;
      else draft.routine_checks.push({ id: uid(), routine_id: routineId, item_id: itemId, period, done: true, updated_at: nowIso() });
      const items = draft.routine_items.filter((item) => item.routine_id === routineId);
      const done = items.every((item) => draft.routine_checks.some((row) => row.item_id === item.id && row.period === period && row.done));
      if (done) setCheer(`${routine.title} is complete.`);
    });
  }

  function addTemplate(id: string) {
    const template = data.settings.prefs.routineTemplates.find((item) => item.id === id);
    if (!template) return;
    update((draft) => {
      const routineId = uid();
      draft.routines.unshift({ id: routineId, title: template.title, area: template.area, cadence: template.cadence, weekdays: template.weekdays, notes: "", updated_at: nowIso() });
      template.items.forEach((title, index) => draft.routine_items.push({ id: uid(), routine_id: routineId, title, sort: index, updated_at: nowIso() }));
    });
  }

  return (
    <>
      <Celebrate show={Boolean(cheer)} text={cheer} />
      <HubPage
        pageId="home"
        title="Sanctuary & routines"
        heading="Home & Life"
        subtitle="Small routines, checked off as you go."
        action={<span className="sr-only">Home</span>}
        sections={[
          {
            id: "today",
            title: "Due today",
            span: "full",
            node: <HomeDue dueIds={due.map((routine) => routine.id)} onToggle={toggle} />,
          },
          {
            id: "routines",
            title: "Routines",
            span: "full",
            node: data.routines.length ? <Card className="grid gap-2">{data.routines.map((routine) => <div key={routine.id} className="list-row"><span className="text-sm font-medium">{routine.title}</span><Pill tone="soft">{routine.cadence}</Pill></div>)}</Card> : <Empty icon={Home} title="Your home space is ready ✨ Add your first routine and the week can start gently." action={<Button onClick={() => addTemplate(data.settings.prefs.routineTemplates[0]?.id ?? "")}>+ Add now</Button>} />,
          },
          {
            id: "templates",
            title: "Templates",
            span: "full",
            node: (
              <Card className="grid gap-2">
                {data.settings.prefs.routineTemplates.map((template) => (
                  <div key={template.id} className="flex items-center justify-between gap-2">
                    <span className="text-sm">{template.title}</span>
                    <Button variant="soft" onClick={() => addTemplate(template.id)}>Add</Button>
                  </div>
                ))}
              </Card>
            ),
          },
        ]}
      />
    </>
  );
}

function HomeDue({ dueIds, onToggle }: { dueIds: string[]; onToggle: (routineId: string, itemId: string) => void }) {
  const { data } = useLife();
  const { today } = useToday();
  const [room, setRoom] = useState("All chores");
  const reset = data.routines.find((routine) => routine.area === "home" && /reset/i.test(routine.title)) ?? data.routines.find((routine) => routine.area === "home" && routine.cadence === "weekly");
  const resetPeriod = reset ? routinePeriod(reset, today, data.settings.week_start) : null;
  const resetItems = reset ? data.routine_items.filter((item) => item.routine_id === reset.id) : [];
  const resetDone = resetItems.filter((item) => data.routine_checks.some((row) => row.item_id === item.id && row.period === resetPeriod && row.done)).length;
  const resetPct = resetItems.length ? Math.round((resetDone / resetItems.length) * 100) : 0;
  const weekIds = data.routines.filter((routine) => routine.area === "home").map((routine) => routine.id);
  const rows = weekIds.flatMap((routineId) => {
    const routine = data.routines.find((item) => item.id === routineId);
    if (!routine) return [];
    const dueToday = dueIds.includes(routineId);
    const period = routinePeriod(routine, today, data.settings.week_start);
    return data.routine_items.filter((item) => item.routine_id === routineId).sort((a, b) => a.sort - b.sort).map((item) => ({
      routine,
      item,
      dueToday,
      done: data.routine_checks.some((row) => row.item_id === item.id && row.period === period && row.done),
    }));
  }).filter((row) => row.dueToday || !row.done);
  const rooms = ["All chores", ...Array.from(new Set(rows.map((row) => row.routine.title)))];
  const shown = room === "All chores" ? rows : rows.filter((row) => row.routine.title === room);
  const open = shown.filter((row) => !row.done).length;
  const supplies = data.home_notes.find((note) => /supply/i.test(note.title))?.body.split(",").map((item) => item.trim()).filter(Boolean) ?? [];
  return (
    <div className="grid gap-3">
      <section className="reset-hero">
        <div>
          <p className="text-xs font-bold">{reset?.title ?? "This week"}</p>
          <p className="font-heading text-2xl">{resetItems.length ? `${resetDone} of ${resetItems.length} complete` : "Ready when you are"}</p>
          <p className="text-sm">{resetItems.length - resetDone ? `${resetItems.length - resetDone} left in this reset.` : resetItems.length ? "This reset is done." : "Add a home routine and this space will fill in."}</p>
        </div>
        <div className="reset-ring" style={{ ["--pct" as string]: `${resetPct}%` }}><span>{resetPct}%</span></div>
      </section>
      <div className="filter-row">
        {rooms.map((item) => <button key={item} className={`soft-chip ${room === item ? "on" : ""}`} onClick={() => setRoom(item)}>{item === "All chores" ? item : item.replace("Weekly ", "").replace("Daily ", "")}</button>)}
      </div>
      <section className="stat-card">
        <div className="mb-1 flex items-center justify-between"><h2 className="font-heading text-lg">Due today</h2><span className="badge-left">{open} left</span></div>
        {shown.length ? shown.map((row) => (
          <button key={row.item.id} className="chore-row" onClick={() => onToggle(row.routine.id, row.item.id)}>
            <span className={`check-circle ${row.done ? "done" : ""}`}>{row.done ? "✓" : ""}</span>
            <span>
              <span className={`block text-sm font-semibold ${row.done ? "line-through text-[var(--ink-muted)]" : ""}`}>{row.item.title}</span>
              <span className="block text-xs text-[var(--ink-muted)]">{row.routine.cadence} · {row.routine.title}</span>
            </span>
            <span className={`mini-badge ${row.done ? "sage" : ""}`}>{row.done ? "Done" : row.routine.cadence}</span>
          </button>
        )) : <p className="text-sm text-[var(--ink-muted)]">Today is open. Enjoy the space.</p>}
      </section>
      {supplies.length ? (
        <section className="stat-card">
          <div className="mb-2 flex items-center justify-between"><h2 className="font-heading text-lg">Home restock</h2><span className="text-xs font-semibold text-[var(--brand-deep)]">From your supply list</span></div>
          <div className="flex flex-wrap gap-2">{supplies.map((item, index) => <span key={item} className={`mini-badge ${["gold", "sky", "brand", "orchid"][index % 4]}`}>{item}</span>)}</div>
        </section>
      ) : null}
    </div>
  );
}

export function BeautyScreen() {
  const { data, update } = useLife();
  const [beautyName, setBeautyName] = useState("");
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState("All");
  const { today } = useToday();
  const focus = useSearchParams().get("item") ?? "";

  useEffect(() => {
    if (!focus) return;
    document.getElementById(`beauty-${focus}`)?.scrollIntoView({ block: "center" });
  }, [focus]);
  const due = beautyDueSoon(data.beauty_items, today);
  const horizon = addDays(today, 90);
  const filters = ["All", ...Array.from(new Set(data.beauty_items.map((item) => item.name.split(" ")[0])))].slice(0, 5);
  const shown = filter === "All" ? data.beauty_items : data.beauty_items.filter((item) => item.name.startsWith(filter));

  function markDone(item: BeautyItem) {
    update((draft) => {
      const row = draft.beauty_items.find((entry) => entry.id === item.id);
      if (row) { row.last_done = today; row.updated_at = nowIso(); }
    });
  }

  return (
    <HubPage
      pageId="beauty"
      title="Maintenance & glow"
      heading="Beauty"
      subtitle="Next dates update when you mark something done."
      action={<button className="icon-btn primary" aria-label="Add beauty item" onClick={() => setAdding((value) => !value)}>+</button>}
      sections={[
        { id: "due", title: "Due soon", span: "full", node: (
          <div className="grid gap-3">
            <div className="care-banner">
              <div>
                <p className="text-sm font-semibold">{due.length ? `${due.length} ritual${due.length === 1 ? "" : "s"} due soon` : "Nothing due in the next two weeks."}</p>
                <p className="text-xs">{due.slice(0, 2).map((row) => row.item.name).join(" · ") || "Mark something done to refresh the next date."}</p>
              </div>
            </div>
            {adding ? (
              <div className="flex gap-2">
                <input className={inputClass} aria-label="Beauty item name" placeholder="Add brows, nails, or anything else" value={beautyName} onChange={(event) => setBeautyName(event.target.value)} />
                <Button onClick={() => {
                  if (!beautyName.trim()) return;
                  update((draft) => {
                    draft.beauty_items.unshift({ id: uid(), name: beautyName.trim(), last_done: today, interval_count: 4, interval_unit: "weeks", cost: null, provider: "", notes: "", updated_at: nowIso() });
                  });
                  setBeautyName("");
                  setAdding(false);
                }}>Add</Button>
              </div>
            ) : null}
            <div className="filter-row">
              {filters.map((item) => <button key={item} className={`soft-chip ${filter === item ? "on" : ""}`} onClick={() => setFilter(item)}>{item === "All" ? `All (${data.beauty_items.length})` : item}</button>)}
            </div>
          </div>
        ) },
        {
          id: "items",
          title: "Schedule",
          span: "full",
          node: shown.length ? (
            <div className="grid gap-2">
              {shown.map((item) => {
                const next = nextBeautyDate(item);
                const days = next ? Math.round((new Date(`${next}T12:00:00Z`).getTime() - new Date(`${today}T12:00:00Z`).getTime()) / 86400000) : null;
                const span = item.interval_unit === "days" ? item.interval_count : item.interval_unit === "weeks" ? item.interval_count * 7 : item.interval_count * 30;
                const elapsed = item.last_done ? Math.max(0, Math.round((new Date(`${today}T12:00:00Z`).getTime() - new Date(`${item.last_done}T12:00:00Z`).getTime()) / 86400000)) : 0;
                const pct = Math.max(8, Math.min(100, Math.round((elapsed / Math.max(1, span)) * 100)));
                const ring = pct >= 90 ? "var(--coral-fill)" : pct >= 70 ? "var(--gold-fill)" : "var(--brand-fill)";
                return (
                  <article key={item.id} id={`beauty-${item.id}`} className={`ritual-row ${focus === item.id ? "is-target" : ""}`}>
                    <div className="ritual-ring" style={{ ["--pct" as string]: `${pct}%`, ["--ring" as string]: ring }}><span>{pct}%</span></div>
                    <div>
                      <h2 className="text-[15px] font-bold leading-tight">{item.name}</h2>
                      <p className="text-xs text-[var(--ink-muted)]">Every {item.interval_count} {item.interval_unit} · {days == null ? "No date" : days <= 0 ? "Due" : `${days} day${days === 1 ? "" : "s"} left`}</p>
                      <p className="text-xs text-[var(--ink-muted)]">{beautyOccurrences(item, today, horizon).slice(0, 2).map(formatShort).join(" · ") || "—"}</p>
                    </div>
                    <button type="button" className="done-pill" onClick={() => markDone(item)}>Done</button>
                  </article>
                );
              })}
            </div>
          ) : <Empty icon={Flower2} title="Your beauty rhythm is ready ✨ Add the first ritual you want to keep." action={<Button onClick={() => setAdding(true)}>+ Add now</Button>} />,
        },
      ]}
    />
  );
}

export function VisionScreen() {
  const { data, update } = useLife();
  const { today } = useToday();
  const focus = useSearchParams().get("item") ?? "";

  useEffect(() => {
    if (!focus) return;
    document.getElementById(`goal-${focus}`)?.scrollIntoView({ block: "center" });
  }, [focus]);
  const year = Number(today.slice(0, 4)) + 1;
  const board = data.vision_boards.find((item) => item.year === year) ?? data.vision_boards[0];
  const items = data.vision_items.filter((item) => item.board_id === board?.id);
  const images = items.filter((item) => item.kind === "image" && item.image_url);
  const [statement, setStatement] = useState("");
  const [pictureError, setPictureError] = useState("");

  function ensureBoard() {
    if (board) return board.id;
    const id = uid();
    update((draft) => { draft.vision_boards.push({ id, year, title: `${year} vision`, updated_at: nowIso() }); });
    return id;
  }

  return (
    <HubPage
      pageId="vision"
      title="North star"
      heading="Vision Board"
      subtitle={board?.title ?? `${year} vision`}
      action={<label className="icon-btn primary" aria-label="Add a picture">+<input id="vision-picture" className="sr-only" type="file" accept="image/*" multiple onChange={(event) => {
        const input = event.target;
        const files = Array.from(input.files ?? []).slice(0, 6);
        if (!files.length) return;
        void (async () => {
          const pictures: string[] = [];
          for (const file of files) {
            try { pictures.push(await shrinkImage(file)); } catch { /* not a readable picture */ }
          }
          input.value = "";
          if (!pictures.length) return setPictureError("That picture could not be read. Try a screenshot or a JPEG.");
          setPictureError("");
          const boardId = ensureBoard();
          update((draft) => { for (const picture of pictures) draft.vision_items.unshift({ id: uid(), board_id: boardId, kind: "image", body: "", image_url: picture, goal_id: null, milestone_id: null, updated_at: nowIso() }); });
        })();
      }} /></label>}
      sections={[
        { id: "board", title: "Vision board", span: "full", node: (
          <div className="grid gap-3">
            {pictureError ? <p className="text-sm" role="alert">{pictureError}</p> : null}
            {images.length ? (
              <div className="vision-grid">
                {images.map((item, index) => (
                  <figure key={item.id} className="vision-tile">
                    <img src={item.image_url} alt={item.body || "Vision board picture"} />
                    <button className="text-sm text-[var(--brand)]" onClick={() => update((draft) => { draft.vision_items = draft.vision_items.filter((row) => row.id !== item.id); })}>Remove</button>
                    <figcaption>
                      <p className="vk">{["Home", "Money", "Wellness", "Adventure"][index] ?? "Vision"}</p>
                      <p className="vt">{item.body}</p>
                    </figcaption>
                  </figure>
                ))}
              </div>
            ) : <Empty icon={Star} title="Your vision board is ready ✨ Add a picture that feels like the life you want." action={<Button onClick={() => document.getElementById("vision-picture")?.click()}>+ Add now</Button>} />}
          </div>
        ) },
        {
          id: "statements",
          title: "Statements",
          span: "full",
          node: (
            <Card className="grid gap-2">
              {items.filter((item) => item.kind === "statement").map((item) => <p key={item.id} className="rounded-2xl bg-[var(--primary-50)] px-3 py-2 text-sm">{item.body}</p>)}
              <Field label="New statement"><input className={inputClass} value={statement} onChange={(e) => setStatement(e.target.value)} /></Field>
              <Button onClick={() => {
                if (!statement.trim()) return;
                const boardId = ensureBoard();
                update((draft) => { draft.vision_items.unshift({ id: uid(), board_id: boardId, kind: "statement", body: statement.trim(), image_url: "", goal_id: null, milestone_id: null, updated_at: nowIso() }); });
                setStatement("");
              }}>Add statement</Button>
            </Card>
          ),
        },
        {
          id: "links",
          title: "Goals and milestones",
          span: "full",
          node: (
            data.goals.length || data.milestones.length ? (
            <Card className="grid gap-3">
              <h2 className="font-heading text-lg">Pinned milestones</h2>
              {data.goals.map((goal) => {
                const pct = goal.target_value ? Math.min(100, Math.round((goal.progress_value / goal.target_value) * 100)) : 0;
                return <div key={goal.id} id={`goal-${goal.id}`} className={focus === goal.id ? "is-target" : ""}><div className="flex justify-between text-sm font-semibold"><span>{goal.title}</span><span>{pct}%</span></div><div className="bar-track mt-1"><div className="bar-fill sage" style={{ width: `${pct}%` }} /></div><p className="mt-1 text-xs text-[var(--ink-muted)]">{goal.next_step || "No next step"}</p></div>;
              })}
              {data.milestones.filter((item) => !item.done).slice(0, 4).map((item) => <p key={item.id} className="text-sm text-[var(--muted)]">Milestone · {item.title}</p>)}
            </Card>
            ) : <Empty icon={Star} title="Pin a goal and it will shine here beside your vision." action={<Link href="/planner/quarter"><Button>+ Add now</Button></Link>} />
          ),
        },
      ]}
    />
  );
}

export function MiscScreen() {
  const { data, update } = useLife();
  const { today } = useToday();
  const [text, setText] = useState("");
  const open = data.brain_dump.filter((item) => !item.done);
  const done = data.brain_dump.filter((item) => item.done);

  function capture() {
    if (!text.trim()) return;
    const stamp = nowIso();
    update((draft) => { draft.brain_dump.unshift({ id: uid(), body: text.trim(), done: false, created_at: stamp, updated_at: stamp }); });
    setText("");
  }

  return (
    <HubPage
      pageId="misc"
      title="Zero-friction capture"
      heading="Brain Dump"
      subtitle="Catch a thought, then sort it later."
      sections={[
        {
          id: "capture",
          title: "Quick capture",
          span: "full",
          node: (
            <div className="capture-bar">
              <input aria-label="Brain dump" placeholder="Drop a thought, link, or wish…" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") capture(); }} />
              <Button onClick={capture}>Save</Button>
            </div>
          ),
        },
        {
          id: "open",
          title: "To review",
          span: "full",
          node: open.length ? (
            <div className="grid gap-3">
              {open.map((item, index) => (
                <article key={item.id} className={`note-card ${index % 3 === 1 ? "wish" : index % 3 === 2 ? "quote" : ""}`}>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="mini-badge">{["Idea", "Wishlist", "Later"][index % 3]}</span>
                    <span className="text-[11px] font-semibold text-[var(--ink-muted)]">{item.created_at.slice(0, 10) === today ? "Today" : formatShort(item.created_at.slice(0, 10))}</span>
                  </div>
                  <p className="text-sm font-semibold">{item.body}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button variant="soft" onClick={() => update((draft) => { const row = draft.brain_dump.find((entry) => entry.id === item.id); if (row) row.done = true; })}>Done</Button>
                    <Button variant="ghost" onClick={() => update((draft) => {
                      draft.tasks.unshift({ id: uid(), title: item.body, notes: "", date: today, start: null, end: null, priority_rank: null, done: false, hub_tag: "personal", repeat_rule: "none", due_date: today, completed_at: null, updated_at: nowIso() });
                      const row = draft.brain_dump.find((entry) => entry.id === item.id); if (row) row.done = true;
                    })}>Make task</Button>
                    <Button variant="ghost" onClick={() => update((draft) => {
                      draft.appointments.unshift({ id: uid(), title: item.body, kind: "Personal", date: today, start: null, end: null, provider: "", place: "", address: "", phone: "", notes: "", reminder_min: null, updated_at: nowIso() });
                      const row = draft.brain_dump.find((entry) => entry.id === item.id); if (row) row.done = true;
                    })}>Make appointment</Button>
                    <Button variant="ghost" onClick={() => update((draft) => {
                      draft.goals.unshift({ id: uid(), title: item.body, horizon: "quarter", start: today, end: addDays(today, 90), progress_mode: "value", progress_value: 0, target_value: 1, pinned: false, icon: "star", next_step: "", target_date: null, updated_at: nowIso() });
                      const row = draft.brain_dump.find((entry) => entry.id === item.id); if (row) row.done = true;
                    })}>Make goal</Button>
                  </div>
                </article>
              ))}
            </div>
          ) : <Empty icon={Sparkles} title="Your mind is clear ✨ Drop a thought above whenever one arrives." />,
        },
        { id: "done", title: "Done", span: "full", node: done.length ? <Card className="grid gap-2">{done.map((item) => <p key={item.id} className="text-sm text-[var(--muted)]">{item.body}</p>)}</Card> : <Empty icon={Sparkles} title="Sorted thoughts will rest here after you review them." /> },
      ]}
    />
  );
}

export function CoachScreen() {
  const { data, update, mode } = useLife();
  const { today } = useToday();
  const flags = headsUp(data, today);
  const [message, setMessage] = useState("");
  const [reply, setReply] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [key, setKey] = useState("");
  const [reportFor, setReportFor] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [reportNote, setReportNote] = useState("");
  const prefs = data.settings.prefs.coach;
  const thread = data.coach_messages;

  function remember(userText: string, answer: string) {
    update((draft) => {
      const stamp = nowIso();
      draft.coach_messages.push({ id: uid(), role: "user", body: userText, created_at: stamp, updated_at: stamp });
      draft.coach_messages.push({ id: uid(), role: "assistant", body: answer, created_at: stamp, updated_at: stamp });
    });
  }

  async function send(text: string) {
    if (!text.trim()) return;
    const userText = text.trim();
    setReply("Thinking…");
    if (mode === "demo") {
      const answer = coachSafetyReply(userText) ?? "I can help you sort the day. Nothing changes unless you say so.";
      remember(userText, answer);
      setReply("");
      setMessage("");
      return;
    }
    const response = await apiSend("/api/coach", "POST", { message: userText });
    const payload = await response.json().catch(() => ({}));
    const answer = payload.reply ?? payload.error ?? "The coach could not answer.";
    if (payload.reply) remember(userText, answer);
    setReply(payload.reply ? "" : answer);
    setMessage("");
  }

  async function report(item: { id: string; body: string }) {
    if (!reportReason.trim()) return setReportNote("Say what was wrong with that reply.");
    if (mode === "demo") {
      const saved = JSON.parse(window.localStorage.getItem("lifehq.coach.reports") ?? "[]") as unknown[];
      saved.push({ id: item.id, reason: reportReason.trim(), at: nowIso() });
      window.localStorage.setItem("lifehq.coach.reports", JSON.stringify(saved));
      setReportNote("Report saved on this device.");
      setReportFor(null);
      setReportReason("");
      return;
    }
    const response = await apiSend("/api/coach/report", "POST", { message_id: item.id, reason: reportReason, reply: item.body });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) return setReportNote(payload.error ?? "Could not save that report.");
    setReportNote("Report saved. Thank you.");
    setReportFor(null);
    setReportReason("");
  }

  return (
    <HubPage
      pageId="coach"
      title="Private companion"
      heading="Life Coach"
      subtitle="AI coach. A calm second look. Nothing changes unless you confirm."
      sections={[
        { id: "headsup", title: "Heads up", span: "full", node: <section className="coach-pattern"><div className="mb-1 flex justify-between text-xs font-bold"><span>Heads up</span><span>Pattern, not cause</span></div>{flags.length ? flags.slice(0, 2).map((flag) => <p key={flag.id} className="text-sm">{flag.message}</p>) : <p className="text-sm">The next few days look gentle.</p>}</section> },
        {
          id: "chat",
          title: "Chat",
          span: "full",
          node: (
            <Card className="flex min-h-[20rem] flex-col gap-3 md:min-h-[28rem]">
              {!prefs.aiConsent ? (
                <div className="grid gap-3">
                  <p className="text-sm text-[var(--muted)]">{COACH_DISCLAIMER} Coach can look at the parts of Life HQ you allow. When you send a message, it and that information go to Anthropic, the company that makes the Claude AI. <a className="text-[var(--brand)]" href="/privacy">Privacy Policy</a></p>
                  <p className="text-sm text-[var(--muted)]">{CRISIS_REPLY}</p>
                  <Button onClick={() => update((draft) => { draft.settings.prefs.coach.aiConsent = true; })}>I agree</Button>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-[var(--muted)]">AI coach. Ask in your own words. {COACH_DISCLAIMER}</p>
                    <button className="text-sm font-medium text-[var(--brand)]" onClick={() => setSettingsOpen((value) => !value)}>{settingsOpen ? "Hide options" : "What I can see"}</button>
                  </div>
                  {settingsOpen ? (
                    <div className="grid gap-2 rounded-2xl bg-[var(--primary-50)] p-3 text-sm">
                      {([
                        ["schedule", "Calendar and appointments"],
                        ["tasks", "Tasks"],
                        ["goals", "Goals"],
                        ["money", "Money"],
                        ["health", "Wellness"],
                        ["email", "Important email"],
                      ] as const).map(([keyName, label]) => (
                        <label key={keyName} className="flex items-center gap-2">
                          <input type="checkbox" checked={prefs[keyName]} onChange={(event) => update((draft) => { draft.settings.prefs.coach[keyName] = event.target.checked; })} />
                          {label}
                        </label>
                      ))}
                      {mode === "production" ? (
                        <div className="grid gap-2">
                          <Field label="Claude API key"><input className={inputClass} type="password" value={key} onChange={(e) => setKey(e.target.value)} /></Field>
                          <Button variant="soft" onClick={() => void apiSend("/api/coach/key", "POST", { key }).then(() => update((draft) => { draft.settings.prefs.coach.keySaved = true; setKey(""); }))}>Save key</Button>
                        </div>
                      ) : <p className="text-[var(--muted)]">Demo coach stays on this device.</p>}
                    </div>
                  ) : null}
                  <div className="grid flex-1 gap-2 overflow-auto">
                    {thread.map((item) => (
                      <div key={item.id} className={`max-w-[85%] rounded-[22px] px-3 py-2 text-sm ${item.role === "user" ? "ml-auto bg-[var(--brand)] text-[var(--on-brand)]" : "bg-[var(--primary-50)]"}`}>
                        {item.role === "assistant" ? <p className="mb-1 text-xs font-semibold text-[var(--muted)]">AI reply</p> : null}
                        {item.body}
                        {item.role === "assistant" ? (
                          <button className="tap mt-2 block text-sm font-medium text-[var(--brand)]" onClick={() => { setReportFor(item.id); setReportNote(""); }}>Report this reply</button>
                        ) : null}
                        {reportFor === item.id ? (
                          <div className="mt-2 grid gap-2">
                            <Field label="What was wrong?"><input className={inputClass} value={reportReason} onChange={(event) => setReportReason(event.target.value)} /></Field>
                            <Button variant="soft" onClick={() => void report(item)}>Send report</Button>
                          </div>
                        ) : null}
                      </div>
                    ))}
                    {reply ? <p className="text-sm text-[var(--muted)]">{reply}</p> : null}
                    {reportNote ? <p className="text-sm" role="status">{reportNote}</p> : null}
                    <p className="text-xs text-[var(--muted)]">{CRISIS_REPLY}</p>
                  </div>
                  <div className="flex gap-2">
                    <input className={inputClass} aria-label="Message" placeholder="Ask the coach…" value={message} onChange={(e) => setMessage(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void send(message); }} />
                    <Button onClick={() => void send(message)}>Send</Button>
                  </div>
                </>
              )}
            </Card>
          ),
        },
        {
          id: "prompts",
          title: "Guided prompts",
          span: "full",
          node: (
            <div className="flex flex-wrap gap-2 pb-16 md:pb-1">
              {["What should I protect on my calendar today?", "Help me pick three priorities.", "I feel behind. Where should I start?"].map((prompt) => (
                <button key={prompt} className="tap press shrink-0 rounded-full bg-[var(--primary-50)] px-3 py-2 text-left text-sm" onClick={() => { setMessage(prompt); void send(prompt); }}>{prompt}</button>
              ))}
            </div>
          ),
        },
      ]}
    />
  );
}

export function DesignScreen() {
  const { data, update } = useLife();
  const design = data.settings.prefs.design;
  const [themeName, setThemeName] = useState("");
  const [code, setCode] = useState("");
  const preview = useMemo(() => design, [design]);

  function patch(recipe: (design: DesignSettings) => void) {
    update((draft) => { recipe(draft.settings.prefs.design); });
  }

  function exportTheme() {
    const payload = JSON.stringify({ name: themeName || "Life HQ theme", design });
    setCode(btoa(unescape(encodeURIComponent(payload))));
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "life-hq-theme.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  function exportImage() {
    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = 420;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = design.colors.background;
    ctx.fillRect(0, 0, 720, 420);
    ctx.fillStyle = design.colors.surface;
    ctx.fillRect(40, 40, 640, 160);
    ctx.fillStyle = design.colors.primary;
    ctx.fillRect(40, 230, 200, 120);
    ctx.fillStyle = design.colors.secondary;
    ctx.fillRect(260, 230, 200, 120);
    ctx.fillStyle = design.colors.accent;
    ctx.fillRect(480, 230, 200, 120);
    ctx.fillStyle = design.colors.text;
    ctx.font = "32px serif";
    ctx.fillText("Life HQ", 64, 110);
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = "life-hq-theme.png";
    link.click();
  }

  return (
    <HubPage
      pageId="design"
      title="Design Studio"
      subtitle="Your look stays on your account."
      sections={[
        {
          id: "preview",
          title: "Live preview",
          span: "full",
          node: (
            <div className="sticky top-3 z-10">
              <Card style={{ background: preview.colors.surface, color: preview.colors.text, borderRadius: preview.radius }}>
                <p className="text-sm" style={{ color: preview.colors.primary }}>Live preview</p>
                <h2 className="font-heading text-3xl">A softer day</h2>
                <p className="mt-2 text-sm">Cards, type, and color update as you edit.</p>
                <div className="mt-3 flex gap-2">
                  {[preview.colors.primary, preview.colors.secondary, preview.colors.accent].map((color) => <span key={color} className="h-8 w-8 rounded-full" style={{ background: color }} />)}
                </div>
              </Card>
            </div>
          ),
        },
        {
          id: "studio",
          title: "Studio",
          span: "full",
          node: (
            <Card className="grid gap-4">
              <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                {starterThemes().map((theme) => (
                  <button
                    key={theme.name}
                    className="press rounded-[22px] border border-[var(--line)] p-3 text-left"
                    style={{ background: theme.design.colors.background, color: theme.design.colors.text }}
                    onClick={() => patch((current) => { Object.assign(current, theme.design, { colors: { ...theme.design.colors } }); })}
                  >
                    <span className="mb-2 flex gap-1">
                      {[theme.design.colors.primary, theme.design.colors.secondary, theme.design.colors.accent].map((color) => <span key={color} className="h-5 w-5 rounded-full" style={{ background: color }} />)}
                    </span>
                    <span className="text-sm font-medium">{theme.name}</span>
                  </button>
                ))}
              </div>
              {(["primary", "secondary", "accent", "background", "text", "surface"] as const).map((key) => (
                <Field key={key} label={key}><input className={inputClass} type="color" value={design.colors[key]} onChange={(e) => patch((current) => { current.colors[key] = e.target.value; current.look = "custom"; })} /></Field>
              ))}
              <Field label="Fonts">
                <select className={inputClass} value={design.font} onChange={(e) => patch((current) => { current.font = e.target.value as DesignSettings["font"]; })}>
                  <option value="classic">Playfair and Montserrat</option>
                  <option value="soft">Fraunces and Nunito Sans</option>
                  <option value="editorial">Cormorant and Source Sans</option>
                  <option value="clean">Libre Baskerville and Karla</option>
                </select>
              </Field>
              <Field label="Corner roundness"><input className="w-full" type="range" min={12} max={32} value={design.radius} onChange={(e) => patch((current) => { current.radius = Number(e.target.value); })} /></Field>
              <Field label="Card style">
                <select className={inputClass} value={design.card} onChange={(e) => patch((current) => { current.card = e.target.value as DesignSettings["card"]; })}>
                  <option value="tinted">Tinted</option><option value="soft">Soft</option><option value="outline">Outline</option>
                </select>
              </Field>
              <Field label="Density">
                <select className={inputClass} value={design.density} onChange={(e) => patch((current) => { current.density = e.target.value as DesignSettings["density"]; })}>
                  <option value="comfortable">Comfortable</option><option value="compact">Compact</option>
                </select>
              </Field>
              <Field label="Background">
                <select className={inputClass} value={design.background} onChange={(e) => patch((current) => { current.background = e.target.value as DesignSettings["background"]; })}>
                  <option value="wash">Soft wash</option><option value="plain">Plain</option><option value="tint">Tint</option>
                </select>
              </Field>
              <label className="press flex cursor-pointer items-center justify-center rounded-2xl border border-dashed border-[var(--line)] px-4 py-4 text-sm font-medium">
                Add a background image
                <input className="sr-only" type="file" accept="image/*" onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => patch((current) => { current.cover = String(reader.result ?? ""); });
                  reader.readAsDataURL(file);
                }} />
              </label>
              <Field label="Theme name"><input className={inputClass} value={themeName} onChange={(e) => setThemeName(e.target.value)} /></Field>
              <Button variant="soft" onClick={() => update((draft) => { draft.design_themes.unshift({ id: uid(), name: themeName || "Saved theme", payload: draft.settings.prefs.design, updated_at: nowIso() }); })}>Save theme</Button>
              <div className="flex flex-wrap gap-2">
                <Button onClick={exportTheme}>Export theme</Button>
                <Button variant="ghost" onClick={exportImage}>Preview image</Button>
                <Button variant="ghost" onClick={() => patch((current) => { Object.assign(current, defaultDesign()); })}>Reset look</Button>
              </div>
              <Field label="Import theme code"><input className={inputClass} value={code} onChange={(e) => setCode(e.target.value)} /></Field>
              <Button variant="soft" onClick={() => {
                try {
                  const parsed = JSON.parse(decodeURIComponent(escape(atob(code)))) as { design: DesignSettings };
                  patch((current) => { Object.assign(current, parsed.design); });
                } catch {
                  try {
                    const parsed = JSON.parse(code) as { design?: DesignSettings } & DesignSettings;
                    patch((current) => { Object.assign(current, parsed.design ?? parsed); });
                  } catch { /* ignore bad paste */ }
                }
              }}>Import</Button>
              {data.design_themes.map((theme) => <button key={theme.id} className="text-left text-sm text-[var(--brand)]" onClick={() => patch((current) => { Object.assign(current, theme.payload); })}>{theme.name}</button>)}
              <Link href="/today" className="text-sm font-medium text-[var(--brand)]">See Today</Link>
            </Card>
          ),
        },
      ]}
    />
  );
}
