"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { parseIcs } from "@/lib/ics";
import { nowIso, uid } from "@/lib/ids";
import { apiFetch } from "@/lib/api-client";
import { posthogConfigured, readAnalyticsConsent } from "@/lib/analytics";
import { setAnalyticsConsent } from "@/components/analytics";
import { buildBackup, moneyCsv, parseBackup, trackersCsv } from "@/lib/backup";
import { useLife } from "@/lib/store";
import { Button, Card, Field, PageTitle, inputClass } from "../ui";
import { LegalLinks } from "../legal-links";
import { InstallLifeHQ } from "../install-life-hq";
import { isStandalone } from "@/lib/install";

export function SettingsScreen() {
  const { data, update, mode, resetDemo, signOut, replace } = useLife();
  const [message, setMessage] = useState("");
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
      const response = await apiFetch(`/api/account/export?kind=${kind}`);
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
      return setMessage("That file is not valid JSON.");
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

  async function enableNotifications() {
    if (!("Notification" in window)) return setMessage("This browser does not support notifications.");
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      setMessage("Notifications are off. On iPhone, allow them in Settings after adding Life HQ to the Home Screen.");
      return;
    }
    update((draft) => { draft.settings.notifications_enabled = true; });
    setMessage("Notifications allowed. Briefing text stays generic.");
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
    setMessage(`${events.length} events read from the calendar file.`);
  }

  async function importIcalUrl() {
    if (!settings.ical_url.startsWith("https://")) return setMessage("Use a public https calendar link.");
    const response = await apiFetch("/api/calendar/ical", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: settings.ical_url }) });
    if (!response.ok) return setMessage("Could not read that calendar link.");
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
    setMessage("Calendar subscription imported.");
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
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Appearance</span>
          <Button variant="ghost" onClick={() => update((draft) => {
            const order = ["atelier", "midnight", "stickers"] as const;
            const current = draft.settings.prefs.design.look;
            const next = order[(Math.max(0, order.indexOf(current as typeof order[number])) + 1) % order.length];
            draft.settings.prefs.design.look = next;
            draft.settings.theme = next === "midnight" ? "dark" : "light";
          })}>
            {settings.prefs.design.look === "atelier" ? "Switch to Velvet Midnight" : settings.prefs.design.look === "midnight" ? "Switch to Cool Girl Scrapbook" : "Switch to Atelier Tiffany"}
          </Button>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.hide_amounts} onChange={(e) => update((draft) => { draft.settings.hide_amounts = e.target.checked; })} /> Hide amounts</label>
        <Field label="Water goal"><input className={inputClass} type="number" value={settings.water_goal} onChange={(e) => update((draft) => { draft.settings.water_goal = Number(e.target.value); })} /></Field>
        <Field label="Money buffer"><input className={inputClass} type="number" value={settings.buffer} onChange={(e) => update((draft) => { draft.settings.buffer = Number(e.target.value); })} /></Field>
        <Field label="Payday cadence">
          <select className={inputClass} value={settings.payday_cadence ?? ""} onChange={(e) => update((draft) => { draft.settings.payday_cadence = (e.target.value || null) as typeof settings.payday_cadence; })}>
            <option value="">Not set</option>
            <option value="weekly">Weekly</option>
            <option value="biweekly">Every two weeks</option>
            <option value="semimonthly">Twice a month</option>
            <option value="monthly">Monthly</option>
          </select>
        </Field>
      </Card>

      <Card className="grid gap-3">
        <h2 className="font-heading text-xl">Connections</h2>
        {data.connections.map((connection) => (
          <p key={connection.id} className="text-sm">{connection.provider}: {connection.status} · {connection.detail}</p>
        ))}
        {mode === "production" ? <GoogleConnect /> : <p className="text-sm text-[var(--muted)]">Google connections turn on after Vercel and Google setup. Demo mode uses sample mail.</p>}
        <Field label="Import .ics file"><input className={inputClass} type="file" accept=".ics,text/calendar" onChange={(e) => { const file = e.target.files?.[0]; if (file) void importIcs(file); }} /></Field>
        <Field label="Public iCal link"><input className={inputClass} value={settings.ical_url} onChange={(e) => update((draft) => { draft.settings.ical_url = e.target.value; })} /></Field>
        <Button variant="soft" onClick={() => void importIcalUrl()}>Import calendar link</Button>
      </Card>

      <Card className="grid gap-3">
        <h2 className="font-heading text-xl">Privacy</h2>
        <p className="text-sm text-[var(--muted)]">
          {posthogConfigured()
            ? "Anonymous usage and error reports stay off until you turn them on. They go to PostHog only after that choice. Inputs and page text are masked, session recording stays off, and Life HQ does not track you across other apps."
            : "Analytics stays off until PostHog is configured."}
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
        <p className="text-sm text-[var(--muted)]">Morning around 9 AM, afternoon around 2 PM, Sunday roundup. Lock-screen text stays generic.</p>
        <Button onClick={() => void enableNotifications()}>Turn on notifications</Button>
      </Card>

      <Card className="grid gap-3">
        <h2 className="font-heading text-xl">Data</h2>
        <p className="text-sm text-[var(--muted)]">Download only this account. Restore merges the backup by record id and can be run again safely. Records that are not in the file stay as they are.</p>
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
          <Button variant="danger" onClick={() => {
            if (prompt("Type DELETE to erase Life HQ data") !== "DELETE") return;
            if (!confirm("Delete all Life HQ data? This cannot be undone.")) return;
            void apiFetch("/api/data", { method: "DELETE" }).then(() => window.location.reload());
          }}>Delete data</Button>
        )}
        {mode === "production" ? <Button variant="ghost" onClick={() => void signOut()}>Sign out</Button> : null}
        {mode === "production" ? <AccountTools /> : null}
        {message ? <p className="text-sm">{message}</p> : null}
      </Card>
      {mode === "production" ? <FamilyAdmin /> : null}
    </div>
  );
}

function GoogleConnect() {
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    void apiFetch("/api/family").then((response) => setAdmin(response.ok));
  }, []);
  if (!admin) return <p className="text-sm text-[var(--muted)]">Gmail and Calendar stay with the admin account. Google requires app verification, and Gmail’s restricted access also needs a paid security assessment, before those connections can be offered to other people.</p>;
  return <a className="text-sm font-medium text-[var(--brand)]" href="/api/google/start">Connect Gmail and Calendar</a>;
}

function AccountTools() {
  const [token, setToken] = useState("");
  const [tokens, setTokens] = useState<{ id: string; token_prefix: string; revoked_at: string | null }[]>([]);
  useEffect(() => {
    void apiFetch("/api/import-token").then(async (response) => {
      if (!response.ok) return;
      const payload = await response.json();
      setTokens(payload.tokens ?? []);
    });
  }, [token]);
  return (
    <div className="grid gap-2">
      <Button variant="soft" onClick={() => void apiFetch("/api/import-token", { method: "POST" }).then((response) => response.json()).then((payload) => setToken(payload.token ?? ""))}>Create import token</Button>
      {token ? <p className="text-sm">Copy this token now. It is shown once: {token}</p> : null}
      {tokens.map((item) => (
        <p key={item.id} className="flex items-center justify-between gap-2 text-sm">
          <span>{item.token_prefix}… {item.revoked_at ? "revoked" : "active"}</span>
          {!item.revoked_at ? <button className="text-[var(--brand)]" onClick={() => void apiFetch("/api/import-token", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: item.id }) }).then(() => setTokens((current) => current.map((row) => row.id === item.id ? { ...row, revoked_at: new Date().toISOString() } : row)))}>Revoke</button> : null}
        </p>
      ))}
      <AccountDelete />
    </div>
  );
}

function AccountDelete() {
  const [open, setOpen] = useState(false);
  const [understood, setUnderstood] = useState(false);
  const [adminBlocked, setAdminBlocked] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    void apiFetch("/api/family").then(async (response) => {
      if (!response.ok) return;
      const payload = await response.json();
      const others = (payload.members ?? []).filter((member: { status: string; role: string }) => member.status === "active" && member.role !== "admin");
      setAdminBlocked(others.length > 0);
    });
  }, []);

  async function downloadExport() {
    const response = await apiFetch("/api/account/export?kind=json");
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
    const response = await apiFetch("/api/account", { method: "DELETE" });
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
      {adminBlocked ? <p className="text-sm">Transfer admin to another family member before deleting this account.</p> : null}
      <label className="flex items-start gap-2 text-sm">
        <input className="mt-1" type="checkbox" checked={understood} onChange={(event) => setUnderstood(event.target.checked)} />
        <span>I understand this permanently deletes this account and all of its data.</span>
      </label>
      <Button variant="danger" disabled={!understood || adminBlocked} onClick={() => void remove()}>Delete account permanently</Button>
      <Button variant="ghost" onClick={() => { setOpen(false); setUnderstood(false); }}>Keep my account</Button>
      {message ? <p className="text-sm" role="status">{message}</p> : null}
    </div>
  );
}

function FamilyAdmin() {
  const [allowed, setAllowed] = useState(false);
  const [family, setFamily] = useState<{ id: string } | null>(null);
  const [members, setMembers] = useState<{ user_id: string; email: string; role: string; status: string }[]>([]);
  const [invites, setInvites] = useState<{ id: string; label: string; revoked_at: string | null; used_at: string | null }[]>([]);
  const [invite, setInvite] = useState("");
  const [reset, setReset] = useState("");
  const [tick, setTick] = useState(0);
  useEffect(() => {
    void apiFetch("/api/family").then(async (response) => {
      if (!response.ok) return;
      const payload = await response.json();
      setAllowed(true);
      setFamily(payload.family ?? null);
      setMembers(payload.members ?? []);
      setInvites(payload.invites ?? []);
    });
  }, [invite, tick]);
  if (!allowed) return null;
  return (
    <Card className="mt-4 grid gap-3">
      <h2 className="font-heading text-xl">Family</h2>
      <p className="text-sm text-[var(--muted)]">A family group is optional. Invites and reset codes are shown once. The admin cannot open another person’s Life HQ data. A reset code can sign in as that member, so only issue one when they ask.</p>
      {!family ? <Button onClick={() => void apiFetch("/api/family", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "create" }) }).then(() => setTick((value) => value + 1))}>Create family group</Button> : null}
      {family ? <Button onClick={() => void apiFetch("/api/family", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "invite", label: "Family" }) }).then((response) => response.json()).then((payload) => setInvite(payload.code ?? ""))}>Create invite</Button> : null}
      {invite ? <p className="text-sm">Invite code: {invite}</p> : null}
      {invites.map((item) => (
        <p key={item.id} className="flex items-center justify-between gap-2 text-sm">
          <span>{item.label || "Invite"} · {item.used_at ? "used" : item.revoked_at ? "revoked" : "open"}</span>
          {!item.used_at && !item.revoked_at ? <button className="text-[var(--brand)]" onClick={() => void apiFetch("/api/family", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "revoke", id: item.id }) }).then(() => setInvites((current) => current.map((row) => row.id === item.id ? { ...row, revoked_at: new Date().toISOString() } : row)))}>Revoke</button> : null}
        </p>
      ))}
      {members.map((member) => (
        <div key={member.user_id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>{member.email} · {member.role} · {member.status}</span>
          {member.role !== "admin" && member.status === "active" ? (
            <span className="flex gap-2">
              <button className="text-[var(--brand)]" onClick={() => void apiFetch("/api/family", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "reset", user_id: member.user_id }) }).then((response) => response.json()).then((payload) => setReset(payload.code ?? ""))}>Reset code</button>
              <button className="text-[var(--brand)]" onClick={() => void apiFetch("/api/family", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "transfer", user_id: member.user_id }) }).then(() => window.location.reload())}>Make admin</button>
              <button onClick={() => void apiFetch("/api/family", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "remove", user_id: member.user_id }) })}>Remove</button>
            </span>
          ) : null}
        </div>
      ))}
      {reset ? <p className="text-sm">Reset code: {reset}</p> : null}
    </Card>
  );
}
