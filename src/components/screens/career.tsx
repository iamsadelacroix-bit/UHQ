"use client";

import Link from "next/link";
import { useState } from "react";
import { addDays, formatShort } from "@/lib/dates";
import { useToday } from "@/lib/clock";
import { nowIso, uid } from "@/lib/ids";
import { useLife } from "@/lib/store";
import type { ApplicationStatus } from "@/lib/types";
import { Button, Card, Empty, Field, PageTitle, inputClass } from "../ui";

const STAGES: ApplicationStatus[] = ["saved", "applied", "interview", "offer", "closed"];

export function CareerScreen() {
  const { data, update } = useLife();
  const { today } = useToday();
  const soon = addDays(today, 30);
  const empty = !data.career_goals.length && !data.applications.length;
  const [organization, setOrganization] = useState("");
  const [role, setRole] = useState("");
  const [goal, setGoal] = useState("");
  const [credential, setCredential] = useState("");
  const [contact, setContact] = useState("");

  return (
    <div>
      <PageTitle title="Career" subtitle="Goals, applications, credentials, and contacts." />
      {empty ? <Empty title="Your career space is ready ✨ Add a goal or an application when you want to track one." action={<Button onClick={() => document.getElementById("career-goal")?.focus()}>+ Add now</Button>} /> : null}
      <div className="grid gap-3 md:grid-cols-2">
        <Card>
          <h2 className="font-heading text-xl">Goals</h2>
          {data.career_goals.map((item) => (
            <div key={item.id} className="mt-3 rounded-2xl bg-[var(--page)] p-3">
              <div className="flex justify-between gap-2">
                <p className="font-medium">{item.title}</p>
                <button className="text-sm text-[var(--brand)]" onClick={() => update((draft) => { draft.career_goals = draft.career_goals.filter((row) => row.id !== item.id); })}>Delete</button>
              </div>
              <p className="mt-1 text-sm text-[var(--muted)]">{item.notes || "No notes"}{item.target_date ? ` · ${formatShort(item.target_date)}` : ""}</p>
            </div>
          ))}
          <div className="mt-3 grid gap-2">
            <Field label="Career goal"><input id="career-goal" className={inputClass} value={goal} onChange={(event) => setGoal(event.target.value)} /></Field>
            <Button variant="soft" onClick={() => {
              if (!goal.trim()) return;
              update((draft) => draft.career_goals.push({ id: uid(), title: goal.trim(), notes: "", target_date: addDays(today, 30), updated_at: nowIso() }));
              setGoal("");
            }}>Add goal</Button>
          </div>
        </Card>
        <Card>
          <h2 className="font-heading text-xl">Credentials</h2>
          {data.credentials.map((item) => (
            <p key={item.id} className="mt-2 text-sm">
              {item.name}
              {item.expires ? ` · expires ${formatShort(item.expires)}` : ""}
              {item.expires && item.expires <= today ? " · expired" : item.expires && item.expires <= soon ? " · expires within 30 days" : ""}
            </p>
          ))}
          <div className="mt-3 grid gap-2">
            <Field label="Credential"><input className={inputClass} value={credential} onChange={(event) => setCredential(event.target.value)} /></Field>
            <Button variant="soft" onClick={() => {
              if (!credential.trim()) return;
              update((draft) => draft.credentials.push({ id: uid(), name: credential.trim(), issued: today, expires: addDays(today, 365), updated_at: nowIso() }));
              setCredential("");
            }}>Add credential</Button>
          </div>
          <Link href="/documents" className="mt-3 inline-block text-sm font-medium text-[var(--brand)]">Open related documents</Link>
        </Card>
      </div>
      <Card className="mt-4 grid gap-2 md:grid-cols-3">
        <Field label="Organization"><input className={inputClass} value={organization} onChange={(event) => setOrganization(event.target.value)} /></Field>
        <Field label="Role"><input className={inputClass} value={role} onChange={(event) => setRole(event.target.value)} /></Field>
        <Button className="self-end" onClick={() => {
          if (!organization.trim() || !role.trim()) return;
          update((draft) => draft.applications.unshift({ id: uid(), organization: organization.trim(), role: role.trim(), status: "saved", applied_on: today, follow_up: addDays(today, 7), contact: "", notes: "", updated_at: nowIso() }));
          setOrganization("");
          setRole("");
        }}>Add application</Button>
      </Card>
      <div className="mt-4 grid gap-3 md:grid-cols-5">
        {STAGES.map((stage) => (
          <Card key={stage}>
            <h3 className="font-medium capitalize">{stage}</h3>
            {data.applications.filter((item) => item.status === stage).map((item) => (
              <div key={item.id} className="mt-2 rounded-2xl bg-[var(--page)] p-2 text-sm">
                <p className="font-medium">{item.role}</p>
                <p>{item.organization}</p>
                {item.follow_up ? <p className="text-[var(--muted)]">Follow up {formatShort(item.follow_up)}</p> : null}
                {item.follow_up && item.follow_up < today ? <p>Follow up?</p> : null}
                {item.notes ? <p className="mt-1">{item.notes}</p> : null}
                <select aria-label={`${item.role} status`} className="mt-2 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2 py-1" value={item.status} onChange={(e) => update((draft) => {
                  const row = draft.applications.find((app) => app.id === item.id);
                  if (row) row.status = e.target.value as ApplicationStatus;
                })}>
                  {STAGES.map((value) => <option key={value}>{value}</option>)}
                </select>
                <button className="mt-2 text-[var(--brand)]" onClick={() => update((draft) => { draft.applications = draft.applications.filter((row) => row.id !== item.id); })}>Delete</button>
              </div>
            ))}
          </Card>
        ))}
      </div>
      <Card className="mt-4">
        <h2 className="font-heading text-xl">Contacts</h2>
        {data.career_contacts.map((item) => <p key={item.id} className="mt-2 text-sm">{item.name} · {item.organization}{item.email ? ` · ${item.email}` : ""}{item.notes ? ` · ${item.notes}` : ""}</p>)}
        <div className="mt-3 grid gap-2 md:grid-cols-[1fr_auto]">
          <Field label="Contact name"><input className={inputClass} value={contact} onChange={(event) => setContact(event.target.value)} /></Field>
          <Button className="self-end" variant="soft" onClick={() => {
            if (!contact.trim()) return;
            update((draft) => draft.career_contacts.push({ id: uid(), name: contact.trim(), organization: "", email: "", notes: "", updated_at: nowIso() }));
            setContact("");
          }}>Add contact</Button>
        </div>
      </Card>
    </div>
  );
}
