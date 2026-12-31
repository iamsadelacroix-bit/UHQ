"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { parseIcs } from "@/lib/ics";
import { nowIso, uid } from "@/lib/ids";
import { apiFetch } from "@/lib/api-client";
import { posthogConfigured, readAnalyticsConsent } from "@/lib/analytics";
import { setAnalyticsConsent } from "@/components/analytics";
import { buildBackup, moneyCsv, parseBackup, trackersCsv } from "@/lib/backup";
import { useLife } from "@/lib/store";
import { weekdayIndex } from "@/lib/dates";
import { pushState, turnOffPush, turnOnPush, type PushState } from "@/lib/push";
import { ConfirmButton } from "../form-sheet";
import { Button, Card, Field, PageTitle, inputClass } from "../ui";
import { LegalLinks } from "../legal-links";
import { InstallLifeHQ } from "../install-life-hq";
import { isStandalone } from "@/lib/install";

export function SettingsScreen() {
  const { data, update, mode, resetDemo, signOut, replace } = useLife();
  const [message, setMessage] = useState("");
  const [calendarNote, setCalendarNote] = useState("");
  const [analyticsOn, setAnalyticsOn] = useState(() => readAnalyticsConsent());
  const settings = data.settings;
  const installed = useSyncExternalStore(() => () => {}, () => isStandalone(), () => false);

  function download(name: string, body: string, type: string) {
    const blob = new Blob([body], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function exportData(kind: "json" | "money" | "trackers") {
    if (mode === "production") {
      const response = await apiFetch(`/api/account/export?kind=${kind}`).catch(() => null);
      if (!response) return setMessage("No connection. Try again when you are online.");
      if (!response.ok) return setMessage("Could not export this account.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = kind === "json" ? "life-hq-export.json" : kind === "money" ? "life-hq-money.csv" : "life-hq-trackers.csv";
      link.click();
      URL.revokeObjectURL(url);
      setMessage("Download started. This file contains only this account.");
      return;
    }
    if (kind === "json") download("life-hq-export.json", JSON.stringify(buildBackup(data), null, 2), "application/json");
    if (kind === "money") download("life-hq-money.csv", moneyCsv(data), "text/csv");
    if (kind === "trackers") download("life-hq-trackers.csv", trackersCsv(data), "text/csv");
    setMessage("Download started.");
  }

  async function restoreFile(file: File) {
    const text = await file.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return setMessage("That file is not a Life HQ backup.");
    }
    const backup = parseBackup(parsed);
    if (!backup.ok) return setMessage(backup.error);
    if (mode === "demo") {
      replace(backup.data);
      setMessage("Backup restored on this device.");
      return;
    }
    const response = await apiFetch("/api/account/restore", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: text,
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) return setMessage(payload.error ?? "Could not restore that backup.");
    setMessage("Backup restored. Reloading…");
    window.location.reload();
  }

  async function importIcs(file: File) {
    const text = await file.text();
    const events = parseIcs(text);
    update((draft) => {
      for (const event of events) {
        if (draft.calendar_events.some((item) => item.external_id === event.uid)) continue;
        draft.calendar_events.push({
          id: uid(), title: event.title, date: event.date, start: event.start, end: event.end, source: "ics", external_id: event.uid, location: event.location, updated_at: nowIso(),
        });
      }
    });
    setCalendarNote(events.length ? `${events.length} event${events.length === 1 ? "" : "s"} added from that file.` : "No events were found in that file.");
  }

  async function importIcalUrl() {
    if (!settings.ical_url.startsWith("https://")) return setCalendarNote("Paste a calendar link that starts with https://.");
    const response = await apiFetch("/api/calendar/ical", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: settings.ical_url }) }).catch(() => null);
    if (!response) return setCalendarNote("No connection. Try again when you are online.");
    if (!response.ok) return setCalendarNote("Could not read that calendar link. Check that it is the public one.");
    const payload = await response.json();
    update((draft) => {
      for (const event of payload.events ?? []) {
        if (draft.calendar_events.some((item) => item.external_id === event.uid)) continue;
        draft.calendar_events.push({
          id: uid(), title: event.title, date: event.date, start: event.start, end: event.end, source: "ical", external_id: event.uid, location: event.location ?? "", updated_at: nowIso(),
        });
      }
      const connection = draft.connections.find((item) => item.provider === "ical");
      if (connection) { connection.status = "connected"; connection.last_sync = nowIso(); }
    });
    setCalendarNote("Your calendar is in. Come back and tap Import again to pick up changes.");
  }

  return (
    <div className="grid gap-4">
      <PageTitle title="Settings" />
      {installed ? null : (
        <Card className="grid gap-3">
          <h2 className="font-heading text-xl">Install Life HQ</h2>
          <p className="text-sm text-[var(--muted)]">Put Life HQ on your computer or Home Screen so it opens like its own app.</p>
          <InstallLifeHQ />
        </Card>
      )}
      <Card className="grid gap-3">
        <Field label="Display name"><input className={inputClass} value={settings.display_name} onChange={(e) => update((draft) => { draft.settings.display_name = e.target.value; })} /></Field>
        <Field label="Time zone">
          <select className={inputClass} value={settings.prefs.timezone || ""} onChange={(e) => update((draft) => { draft.settings.prefs.timezone = e.target.value; })}>
            <option value="">Use this device</option>
            {[settings.prefs.timezone, "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "America/Phoenix", "Pacific/Honolulu", "Europe/London", "UTC"].filter((zone, index, list) => zone && list.indexOf(zone) === index).map((zone) => (
              <option key={zone} value={zone}>{zone.replace("_", " ")}</option>
            ))}
          </select>
        </Field>
        <Field label="Week starts">
          <select className={inputClass} value={settings.week_start} onChange={(e) => update((draft) => { draft.settings.week_start = e.target.value as "monday" | "sunday"; })}>
            <option value="monday">Monday</option>
            <option value="sunday">Sunday</option>
          </select>
        </Field>
        <Field label="Look">
          <select className={inputClass} value={["atelier", "midnight", "stickers"].includes(settings.prefs.design.look) ? settings.prefs.design.look : "custom"} onChange={(e) => update((draft) => {
            const next = e.target.value as typeof settings.prefs.design.look;
            draft.settings.prefs.design.look = next;
            draft.settings.theme = next === "midnight" ? "dark" : "light";
          })}>
            <option value="atelier">Atelier Tiffany</option>
            <option value="midnight">Velvet Midnight</option>
            <option value="stickers">Cool Girl Scrapbook</option>
            {["atelier", "midnight", "stickers"].includes(settings.prefs.design.look) ? null : <option value="custom">My own colors</option>}
          </select>
        </Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.hide_amounts} onChange={(e) => update((draft) => { draft.settings.hide_amounts = e.target.checked; })} /> Hide money amounts</label>
        <NumberSetting label={`Water goal (${settings.water_unit} a day)`} value={settings.water_goal} min={1} onSave={(value) => update((draft) => { draft.settings.water_goal = value; })} />
        <NumberSetting label="Money to always keep back ($)" value={settings.buffer} min={0} onSave={(value) => update((draft) => { draft.settings.buffer = value; })} />
        <Field label="How often you are paid">
          <select className={inputClass} value={settings.payday_cadence ?? ""} onChange={(e) => update((draft) => { draft.settings.payday_cadence = (e.target.value || null) as typeof settings.payday_cadence; })}>
            <option value="">Not set</option>
            <option value="weekly">Weekly</option>
            <option value="biweekly">Every two weeks</option>
            <option value="semimonthly">Twice a month</option>
            <option value="monthly">Monthly</option>
          </select>
        </Field>
        {settings.payday_cadence && settings.payday_cadence !== "semimonthly" ? (
          <Field label="Next payday"><input className={inputClass} type="date" value={settings.payday_anchor ?? ""} onChange={(e) => update((draft) => {
            if (!e.target.value) return;
            draft.settings.payday_anchor = e.target.value;
            draft.settings.payday_weekday = weekdayIndex(e.target.value);
          })} /></Field>
        ) : null}
      </Card>

      <Card className="grid gap-3">
        <h2 className="font-heading text-xl">Calendar and mail</h2>
        {mode === "production" ? <GoogleConnect connected={data.connections.some((item) => item.provider === "google_calendar" && item.status === "connected")} /> : <p className="text-sm text-[var(--muted)]">This demo uses sample mail and events.</p>}
        <p className="text-sm text-[var(--muted)]">You can bring in any calendar with its public link, or a calendar file. Banks connect from the Money page.</p>
        <Field label="Calendar file (.ics)"><input className={inputClass} type="file" accept=".ics,text/calendar" onChange={(e) => { const file = e.target.files?.[0]; if (file) void importIcs(file); }} /></Field>
        <Field label="Calendar link"><input className={inputClass} inputMode="url" placeholder="https://" value={settings.ical_url} onChange={(e) => update((draft) => { draft.settings.ical_url = e.target.value; })} /></Field>
        <Button variant="soft" onClick={() => void importIcalUrl()}>Import from link</Button>
        {calendarNote ? <p className="text-sm font-semibold" role="status">{calendarNote}</p> : null}
      </Card>

      <Card className="grid gap-3">
        <h2 className="font-heading text-xl">Privacy</h2>
        <p className="text-sm text-[var(--muted)]">
          {posthogConfigured()
            ? "Off until you turn it on. If you do, anonymous usage and error reports go to PostHog. What you type is hidden, your screen is never recorded, and Life HQ does not track you in other apps."
            : "Usage reports are off. Nothing is sent."}
        </p>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={analyticsOn}
            onChange={(event) => {
              const consent = event.target.checked;
              setAnalyticsOn(consent);
              void setAnalyticsConsent(consent);
              if (mode === "production") {
                void apiFetch("/api/consent", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ analytics: consent }) });
              }
            }}
          />
          Share anonymous usage and error reports
        </label>
        <LegalLinks />
      </Card>

      <Card className="grid gap-3">
        <h2 className="font-heading text-xl">Notifications</h2>
        <p className="text-sm text-[var(--muted)]">A nudge when your morning, afternoon and Sunday briefings are ready. It never shows anything private on your lock screen.</p>
        {mode === "demo" ? <p className="text-sm">Notifications work once you have an account.</p> : <PushSetting onChange={(on) => update((draft) => { draft.settings.notifications_enabled = on; })} />}
      </Card>

      <Card className="grid gap-3">
        <h2 className="font-heading text-xl">Your data</h2>
        <p className="text-sm text-[var(--muted)]">Keep a copy of everything, or bring one back. Restoring adds what is in the file and leaves the rest alone.</p>
        <Button variant="ghost" onClick={() => void exportData("json")}>Download JSON backup</Button>
        <Button variant="ghost" onClick={() => void exportData("money")}>Download money CSV</Button>
        <Button variant="ghost" onClick={() => void exportData("trackers")}>Download trackers CSV</Button>
        <Field label="Restore from JSON backup"><input className={inputClass} type="file" accept="application/json,.json" onChange={(event) => { const file = event.target.files?.[0]; if (file) void restoreFile(file); event.target.value = ""; }} /></Field>
        {mode === "demo" ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="soft" onClick={() => resetDemo(true)}>Reload sample data</Button>
            <Button variant="ghost" onClick={() => resetDemo(false)}>Clear demo data</Button>
          </div>
        ) : (
          <ConfirmButton label="Erase my Life HQ data" question="Yes, erase it all for good" onConfirm={() => {
            void apiFetch("/api/data", { method: "DELETE" }).then((response) => {
              if (response.ok) window.location.reload();
              else setMessage("Nothing was erased. Try again.");
            }).catch(() => setMessage("No connection. Nothing was erased."));
          }} />
        )}
        {mode === "production" ? <Button variant="ghost" onClick={() => void signOut()}>Sign out</Button> : null}
        {mode === "production" ? <AccountTools /> : null}
        {message ? <p className="text-sm font-semibold" role="status">{message}</p> : null}
      </Card>
    </div>
  );
}

function NumberSetting({ label, value, min, onSave }: { label: string; value: number; min: number; onSave: (value: number) => void }) {
  const [text, setText] = useState(String(value));
  const number = Number(text);
  const good = text.trim() !== "" && Number.isFinite(number) && number >= min;
  return (
    <div>
      <Field label={label}><input className={inputClass} inputMode="decimal" value={text} onChange={(event) => {
        setText(event.target.value);
        const next = Number(event.target.value);
        if (event.target.value.trim() && Number.isFinite(next) && next >= min) onSave(next);
      }} /></Field>
      {good ? null : <p className="mt-1 text-sm font-semibold text-[var(--danger)]" role="alert">Use a number of {min} or more.</p>}
    </div>
  );
}

const PUSH_TEXT: Record<PushState, string> = {
  on: "Notifications are on for this phone.",
  off: "",
  blocked: "Notifications are blocked. Open your phone’s Settings, find Life HQ under Notifications, and allow them.",
  install: "On an iPhone, add Life HQ to your Home Screen first. Then open it from there and turn notifications on.",
  unsupported: "This browser does not support notifications.",
};

function PushSetting({ onChange }: { onChange: (on: boolean) => void }) {
  const [state, setState] = useState<PushState | null>(null);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void pushState().then(setState);
  }, []);

  async function change(next: () => Promise<PushState>) {
    setBusy(true);
    setProblem("");
    try {
      const result = await next();
      setState(result);
      onChange(result === "on");
    } catch {
      setProblem("That didn’t go through. Check your connection and try again.");
    }
    setBusy(false);
  }

  return (
    <>
      {state && PUSH_TEXT[state] ? <p className="text-sm font-semibold" role="status">{PUSH_TEXT[state]}</p> : null}
      {problem ? <p className="text-sm font-semibold text-[var(--danger)]" role="alert">{problem}</p> : null}
      {state === "on" ? <Button variant="ghost" disabled={busy} onClick={() => void change(turnOffPush)}>Turn off notifications</Button> : null}
      {state === "off" ? <Button disabled={busy} onClick={() => void change(turnOnPush)}>Turn on notifications</Button> : null}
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

function AccountTools() {
  const [token, setToken] = useState("");
  const [tokens, setTokens] = useState<{ id: string; token_prefix: string; revoked_at: string | null }[]>([]);
  useEffect(() => {
    void apiFetch("/api/import-token").then(async (response) => {
      if (!response.ok) return;
      const payload = await response.json();
      setTokens(payload.tokens ?? []);
    }).catch(() => undefined);
  }, [token]);
  return (
    <div className="grid gap-2">
      <details className="rounded-2xl border border-[var(--line)] p-3">
      <summary className="tap flex items-center text-sm font-semibold">For other apps and assistants</summary>
      <p className="my-2 text-sm text-[var(--muted)]">A private code that lets an app you trust add things to your Life HQ.</p>
      <Button variant="soft" onClick={() => void apiFetch("/api/import-token", { method: "POST" }).then((response) => response.json()).then((payload) => setToken(payload.token ?? "")).catch(() => undefined)}>Create a code</Button>
      {token ? <p className="text-sm">Copy this now. It is shown once: {token}</p> : null}
      {tokens.map((item) => (
        <p key={item.id} className="flex items-center justify-between gap-2 text-sm">
          <span>{item.token_prefix}… {item.revoked_at ? "turned off" : "on"}</span>
          {!item.revoked_at ? <button className="text-[var(--brand)]" onClick={() => void apiFetch("/api/import-token", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: item.id }) }).then(() => setTokens((current) => current.map((row) => row.id === item.id ? { ...row, revoked_at: new Date().toISOString() } : row)))}>Turn off</button> : null}
        </p>
      ))}
      </details>
      <AccountDelete />
    </div>
  );
}

function AccountDelete() {
  const [open, setOpen] = useState(false);
  const [understood, setUnderstood] = useState(false);
  const [message, setMessage] = useState("");

  async function downloadExport() {
    const response = await apiFetch("/api/account/export?kind=json").catch(() => null);
    if (!response) return setMessage("No connection. Try again when you are online.");
    if (!response.ok) return setMessage("Could not export this account.");
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "life-hq-export.json";
    link.click();
    URL.revokeObjectURL(url);
    setMessage("Download started. This file contains only this account.");
  }

  async function remove() {
    const response = await apiFetch("/api/account", { method: "DELETE" }).catch(() => null);
    if (!response) return setMessage("No connection. Nothing was deleted.");
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) return setMessage(payload.error ?? "Could not delete this account.");
    window.location.assign("/sign-in");
  }

  if (!open) {
    return <Button variant="danger" onClick={() => setOpen(true)}>Delete this account</Button>;
  }

  return (
    <div className="grid gap-2 rounded-2xl border border-[var(--line)] p-3">
      <p className="text-sm">Download a copy of this account first if you want to keep your records. Deletion is permanent and removes the sign-in and the stored data.</p>
      <Button variant="ghost" onClick={() => void downloadExport()}>Download JSON backup</Button>
      <label className="flex items-start gap-2 text-sm">
        <input className="mt-1" type="checkbox" checked={understood} onChange={(event) => setUnderstood(event.target.checked)} />
        <span>I understand this permanently deletes this account and all of its data.</span>
      </label>
      <Button variant="danger" disabled={!understood} onClick={() => void remove()}>Delete account permanently</Button>
      <Button variant="ghost" onClick={() => { setOpen(false); setUnderstood(false); }}>Keep my account</Button>
      {message ? <p className="text-sm" role="status">{message}</p> : null}
    </div>
  );
}

