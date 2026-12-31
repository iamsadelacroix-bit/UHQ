"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { parseIcs } from "@/lib/ics";
import { nowIso, uid } from "@/lib/ids";
import { useLife } from "@/lib/store";
import { Button, Field, inputClass } from "./ui";

/** Every way to bring a calendar in. Used in Settings and from the Briefing card. */
export function CalendarConnect({ guide = false }: { guide?: boolean }) {
  const { data, update, mode } = useLife();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const url = data.settings.ical_url;

  function add(events: { uid: string; title: string; date: string; start: string | null; end: string | null; location?: string }[], source: "ics" | "ical") {
    update((draft) => {
      for (const event of events) {
        if (draft.calendar_events.some((item) => item.external_id === event.uid)) continue;
        draft.calendar_events.push({ id: uid(), title: event.title, date: event.date, start: event.start, end: event.end, source, external_id: event.uid, location: event.location ?? "", updated_at: nowIso() });
      }
      const connection = source === "ical" ? draft.connections.find((item) => item.provider === "ical") : undefined;
      if (connection) { connection.status = "connected"; connection.last_sync = nowIso(); }
    });
  }

  async function fromFile(file: File) {
    const events = parseIcs(await file.text());
    add(events, "ics");
    setNote(events.length ? `${events.length} event${events.length === 1 ? "" : "s"} added from that file.` : "No events were found in that file.");
  }

  async function fromLink() {
    // iPhone calendars share links that start with webcal, which is the same address over https.
    const link = url.trim().replace(/^webcal:\/\//i, "https://");
    if (!link.startsWith("https://")) return setNote("Paste a calendar link that starts with https://.");
    if (link !== url) update((draft) => { draft.settings.ical_url = link; });
    setBusy(true);
    const response = await apiFetch("/api/calendar/ical", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: link }) }).catch(() => null);
    setBusy(false);
    if (!response) return setNote("No connection. Try again when you are online.");
    if (!response.ok) return setNote("Could not read that calendar link. Check that you copied all of it.");
    add((await response.json()).events ?? [], "ical");
    setNote("Your calendar is in. Come back and tap Import again to pick up changes.");
  }

  return (
    <div className="grid gap-3">
      {mode === "production" ? <GoogleConnect connected={data.connections.some((item) => item.provider === "google_calendar" && item.status === "connected")} /> : <p className="text-sm text-[var(--muted)]">This demo uses sample mail and events.</p>}
      {guide ? (
        <div className="grid gap-2">
          <p className="text-sm">Copy your calendar’s private link and paste it here.</p>
          <details className="text-sm"><summary className="tap font-semibold">Google Calendar</summary>On a computer, open Google Calendar, then Settings. Pick your calendar on the left, scroll to “Secret address in iCal format”, and copy it.</details>
          <details className="text-sm"><summary className="tap font-semibold">iPhone or iCloud</summary>In the Calendar app, tap Calendars, then the ⓘ beside yours. Turn on Public Calendar and tap Share Link. Anyone with that link can see that calendar.</details>
        </div>
      ) : <p className="text-sm text-[var(--muted)]">You can bring in any calendar with its link, or a calendar file. Banks connect from the Money page.</p>}
      <Field label="Calendar link"><input className={inputClass} inputMode="url" autoCapitalize="none" placeholder="https://" value={url} onChange={(event) => update((draft) => { draft.settings.ical_url = event.target.value; })} /></Field>
      <Button variant={guide ? "primary" : "soft"} disabled={busy} onClick={() => void fromLink()}>{busy ? "Bringing it in…" : "Import from link"}</Button>
      <Field label="Calendar file (.ics)"><input className={inputClass} type="file" accept=".ics,text/calendar" onChange={(event) => { const file = event.target.files?.[0]; if (file) void fromFile(file); }} /></Field>
      {note ? <p className="text-sm font-semibold" role="status">{note}</p> : null}
    </div>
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
