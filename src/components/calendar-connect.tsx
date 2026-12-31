"use client";

import { CalendarDays } from "lucide-react";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { calendarLinks, cleanLink, feedRange, googleLinked, lastFeedSync } from "@/lib/calendar-feed";
import { useToday } from "@/lib/clock";
import { formatShort, formatTime } from "@/lib/dates";
import { nowIso, uid } from "@/lib/ids";
import { useLife } from "@/lib/store";
import type { CalendarLink } from "@/lib/types";
import { useCalendarSync } from "@/lib/use-calendars";
import { ConfirmButton } from "./form-sheet";
import { Button, Field, Modal, inputClass } from "./ui";

const KINDS = {
  iphone: {
    label: "iPhone or iCloud",
    steps: ["Open the Calendar app on your iPhone.", "Tap Calendars at the bottom.", "Tap the ⓘ next to the calendar you want.", "Turn on Public Calendar, then tap Share Link and Copy.", "Come back here and paste it below."],
    note: "No Public Calendar switch? That calendar probably belongs to Google or work, so pick one of those instead.",
  },
  google: {
    label: "Google Calendar",
    steps: ["On a computer, open calendar.google.com.", "Click the gear, then Settings.", "Pick your calendar in the list on the left.", "Scroll to “Secret address in iCal format” and copy it.", "Paste it below."],
    note: "",
  },
  other: {
    label: "Outlook or another",
    steps: ["In your calendar’s settings, look for “Share”, “Publish” or “iCal”.", "Copy the link that ends in .ics.", "Paste it below."],
    note: "",
  },
} as const;
type Kind = keyof typeof KINDS;

function ago(iso: string | null, now: Date): string {
  const minutes = iso ? Math.floor((now.getTime() - Date.parse(iso)) / 60000) : NaN;
  if (!Number.isFinite(minutes)) return "";
  if (minutes < 2) return "Updated just now";
  if (minutes < 60) return `Updated ${minutes} minutes ago`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `Updated ${hours} hour${hours === 1 ? "" : "s"} ago` : `Updated ${Math.floor(hours / 24)} day${hours < 48 ? "" : "s"} ago`;
}

function holds(link: CalendarLink, today: string): string {
  if (link.coming === undefined) return "";
  if (!link.coming) return "Nothing coming up on this calendar";
  const soon = link.next && link.next.date >= today ? ` · next: ${link.next.title}, ${formatShort(link.next.date)}${link.next.start ? ` at ${formatTime(link.next.start)}` : ""}` : "";
  return `${link.coming} coming up${soon}`;
}

/** Every way to bring a calendar in. Used on the Planner, in Settings, and from the Briefing card. */
export function CalendarConnect() {
  const { data, update, mode } = useLife();
  const { now, today, zone } = useToday();
  const sync = useCalendarSync();
  const links = calendarLinks(data);
  const [kind, setKind] = useState<Kind | null>(null);
  const [link, setLink] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(next: typeof links, done: string) {
    setNote("");
    setBusy(true);
    const problem = await sync(next);
    setBusy(false);
    setNote(problem || done);
    return !problem;
  }

  async function connect() {
    const url = cleanLink(link);
    if (!url) return setNote("Paste the whole calendar link. It starts with webcal:// or https://.");
    if (links.some((item) => item.url === url)) return setNote("That calendar is already connected.");
    if (await run([...links, { url, name: "" }], "Connected ✓")) {
      setLink("");
      setKind(null);
    }
  }

  async function paste() {
    try {
      setLink((await navigator.clipboard.readText()).trim());
      setNote("");
    } catch {
      setNote("Press and hold in the box, then tap Paste.");
    }
  }

  async function fromFile(file: File) {
    try {
      const { readCalendar } = await import("@/lib/ics");
      const { events } = readCalendar(await file.text(), { zone, ...feedRange(today) });
      update((draft) => {
        const known = new Set(draft.calendar_events.map((item) => item.external_id));
        for (const event of events) {
          if (known.has(event.uid)) continue;
          known.add(event.uid);
          draft.calendar_events.push({ id: uid(), title: event.title, date: event.date, start: event.start, end: event.end, source: "ics", external_id: event.uid, location: event.location, updated_at: nowIso() });
        }
      });
      setNote(events.length ? `${events.length} event${events.length === 1 ? "" : "s"} added from that file.` : "Nothing in that file is recent or coming up.");
    } catch {
      setNote("No events were found in that file.");
    }
  }

  return (
    <div className="grid gap-3">
      {mode === "production" ? <GoogleConnect connected={googleLinked(data)} /> : null}
      {links.length ? (
        <div className="grid gap-2">
          {links.map((item) => (
            <div key={item.url} className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--primary-50)] px-3 py-2">
              <span className="min-w-0 text-sm"><span className="block truncate font-semibold">{item.name}</span><span className="block text-[var(--muted)]">{holds(item, today)}</span></span>
              <ConfirmButton label="Remove" name={`Remove ${item.name}`} question="Yes, remove" onConfirm={() => void run(links.filter((row) => row.url !== item.url), "Removed, along with its events.")} />
            </div>
          ))}
          <p className="text-sm text-[var(--muted)]">{ago(lastFeedSync(data), now)}. It checks again each time you open Life HQ. Apple can take a while to pass on a change.</p>
          <Button variant="soft" disabled={busy} onClick={() => void run(links, "Up to date ✓")}>{busy ? "Updating…" : "Update now"}</Button>
          <details className="text-sm">
            <summary className="tap font-semibold">Something missing?</summary>
            <p>Your iPhone can hold several calendars, and each one is linked on its own. Open the missing event on your phone and look at the word next to Calendar. If that name is not listed here, add it below.</p>
            <p className="mt-2">If someone else shared that calendar with you, only they can turn on Public Calendar. Ask them to send you its link.</p>
          </details>
        </div>
      ) : null}
      <p className="text-sm font-semibold">{links.length ? "Add another calendar" : "Where is your calendar?"}</p>
      <div className="grid gap-2" role="group" aria-label="Kind of calendar">
        {(Object.keys(KINDS) as Kind[]).map((id) => (
          <button key={id} type="button" aria-expanded={kind === id} className={`pack-card press font-semibold ${kind === id ? "on" : ""}`} onClick={() => { setNote(""); setKind(kind === id ? null : id); }}>{KINDS[id].label}</button>
        ))}
      </div>
      {kind ? (
        <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); void connect(); }}>
          <ol className="connect-steps">{KINDS[kind].steps.map((step) => <li key={step}>{step}</li>)}</ol>
          {KINDS[kind].note ? <p className="text-sm text-[var(--muted)]">{KINDS[kind].note}</p> : null}
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1"><Field label="Calendar link"><input className={inputClass} inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder={kind === "iphone" ? "webcal://" : "https://"} value={link} onChange={(event) => { setNote(""); setLink(event.target.value); }} /></Field></div>
            <Button variant="soft" onClick={() => void paste()}>Paste</Button>
          </div>
          <Button type="submit" disabled={busy}>{busy ? "Connecting…" : "Connect calendar"}</Button>
          <p className="text-sm text-[var(--muted)]">Keep this link to yourself. Anyone who has it can see that calendar. Life HQ only reads it and never changes it.</p>
        </form>
      ) : null}
      {note ? <p className="text-sm font-semibold" role="status">{note}</p> : null}
      <details className="text-sm">
        <summary className="tap font-semibold">I have a calendar file instead</summary>
        <Field label="Calendar file (.ics)"><input className={inputClass} type="file" accept=".ics,text/calendar" onChange={(event) => { const file = event.target.files?.[0]; if (file) void fromFile(file); }} /></Field>
      </details>
    </div>
  );
}

/** The way in from the Planner. A card until a calendar is linked, then one quiet line. */
export function CalendarCard() {
  const { data, update } = useLife();
  const { now } = useToday();
  const [open, setOpen] = useState(false);
  const links = calendarLinks(data);
  const linked = links.length > 0 || googleLinked(data);
  const sync = useCalendarSync();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const away = (data.settings.prefs.hiddenCards ?? []).includes("calendar");
  return (
    <>
      {linked || away ? (
        <div className="mb-3">
        <div className="flex items-center justify-between gap-2">
        <button type="button" className="tap flex min-w-0 items-center gap-2 text-left text-sm font-semibold text-[var(--brand)]" onClick={() => setOpen(true)}>
          <CalendarDays size={16} aria-hidden />
          <span className="min-w-0 truncate">{linked ? `${links.map((item) => item.name).join(", ") || "Google Calendar"}${links.length ? ` · ${ago(lastFeedSync(data), now)}` : ""}` : "Connect iPhone or Google calendar"}</span>
        </button>
        {links.length ? <Button variant="soft" className="shrink-0" disabled={busy} onClick={() => { setBusy(true); void sync(links).then(setProblem).finally(() => setBusy(false)); }}>{busy ? "Updating…" : "Update now"}</Button> : null}
        </div>
        {problem ? <p className="text-sm font-semibold" role="status">{problem}</p> : null}
        </div>
      ) : (
        <section className="connect-card" aria-label="Connect your calendar">
          <CalendarDays size={22} aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">See your iPhone or Google calendar here</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button onClick={() => setOpen(true)}>Connect calendar</Button>
              <Button variant="ghost" onClick={() => update((draft) => { draft.settings.prefs.hiddenCards = [...(draft.settings.prefs.hiddenCards ?? []), "calendar"]; })}>Not now</Button>
            </div>
          </div>
        </section>
      )}
      <Modal title={linked ? "Your calendars" : "Connect your calendar"} open={open} onClose={() => setOpen(false)}><CalendarConnect /></Modal>
    </>
  );
}

function GoogleConnect({ connected }: { connected: boolean }) {
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    void apiFetch("/api/account/role").then(async (response) => {
      if (response.ok) setAdmin(Boolean((await response.json()).admin));
    }).catch(() => undefined);
  }, []);
  if (!admin) return null;
  return (
    <div className="grid gap-2">
      <p className="text-sm">{connected ? "Gmail and Google Calendar are connected." : "Gmail and Google Calendar are not connected yet."}</p>
      <a className="tap inline-flex items-center text-sm font-semibold text-[var(--brand)]" href="/api/google/start">{connected ? "Connect again" : "Connect Gmail and Calendar"}</a>
    </div>
  );
}
