"use client";

import Link from "next/link";
import { useState } from "react";
import { addDays, formatShort } from "@/lib/dates";
import { useToday } from "@/lib/clock";
import { nowIso, uid } from "@/lib/ids";
import { useLife } from "@/lib/store";
import type { Application, ApplicationStatus, CareerContact, CareerGoal, Credential } from "@/lib/types";
import { FormSheet } from "../form-sheet";
import { Button, Card, Empty, PageTitle } from "../ui";

const STAGES: { id: ApplicationStatus; label: string }[] = [
  { id: "saved", label: "Saved" }, { id: "applied", label: "Applied" }, { id: "interview", label: "Interview" }, { id: "offer", label: "Offer" }, { id: "closed", label: "Closed" },
];

type Open =
  | { kind: "application"; row?: Application }
  | { kind: "goal"; row?: CareerGoal }
  | { kind: "credential"; row?: Credential }
  | { kind: "contact"; row?: CareerContact };

export function CareerScreen() {
  const { data, update } = useLife();
  const { today } = useToday();
  const [open, setOpen] = useState<Open | null>(null);
  const soon = addDays(today, 30);
  const empty = !data.career_goals.length && !data.applications.length;
  const close = () => setOpen(null);

  function line(key: string, name: string, meta: string, onClick: () => void, warn = false) {
    return (
      <button key={key} type="button" className="money-line" aria-label={`Edit ${name}`} onClick={onClick}>
        <b className="block">{name}</b>
        {meta ? <span className={`block text-sm ${warn ? "font-semibold text-[var(--danger)]" : "text-[var(--muted)]"}`}>{meta}</span> : null}
      </button>
    );
  }

  function save<T extends { id: string }>(rows: T[], id: string | undefined, next: Omit<T, "id">) {
    const row = rows.find((item) => item.id === id);
    if (row) Object.assign(row, next);
    else rows.unshift({ id: uid(), ...next } as T);
  }

  return (
    <div>
      <PageTitle title="Career" subtitle="Applications, goals, certificates and people." action={<Button onClick={() => setOpen({ kind: "application" })}>Add application</Button>} />
      {empty ? <Empty title="Your career space is ready ✨ Add a goal or an application when you want to track one." action={<Button onClick={() => setOpen({ kind: "goal" })}>+ Add now</Button>} /> : null}
      <div className="grid gap-3">
        {data.applications.length ? (
          <Card>
            <h2 className="font-heading text-xl">Applications</h2>
            {STAGES.map((stage) => {
              const rows = data.applications.filter((item) => item.status === stage.id);
              return rows.length ? (
                <div key={stage.id} className="mt-3">
                  <h3 className="text-sm font-bold text-[var(--brand-deep)]">{stage.label}</h3>
                  {rows.map((item) => {
                    const late = Boolean(item.follow_up && item.follow_up < today && !["closed", "offer"].includes(item.status));
                    return line(item.id, item.role, [item.organization, item.follow_up && !["closed", "offer"].includes(item.status) ? `${late ? "follow-up was" : "follow up"} ${formatShort(item.follow_up)}` : ""].filter(Boolean).join(" · "), () => setOpen({ kind: "application", row: item }), late);
                  })}
                </div>
              ) : null;
            })}
          </Card>
        ) : null}
        <Card>
          <h2 className="font-heading text-xl">Goals</h2>
          {data.career_goals.map((item) => line(item.id, item.title, [item.notes, item.target_date ? `by ${formatShort(item.target_date)}` : ""].filter(Boolean).join(" · "), () => setOpen({ kind: "goal", row: item })))}
          <Button className="mt-3" variant="soft" onClick={() => setOpen({ kind: "goal" })}>+ Add goal</Button>
        </Card>
        <Card>
          <h2 className="font-heading text-xl">Certificates and licenses</h2>
          {data.credentials.map((item) => line(item.id, item.name, !item.expires ? "" : item.expires <= today ? `Expired ${formatShort(item.expires)}` : `Expires ${formatShort(item.expires)}`, () => setOpen({ kind: "credential", row: item }), Boolean(item.expires && item.expires <= soon)))}
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button variant="soft" onClick={() => setOpen({ kind: "credential" })}>+ Add certificate</Button>
            <Link href="/documents" className="tap inline-flex items-center text-sm font-semibold text-[var(--brand)]">Open documents</Link>
          </div>
        </Card>
        <Card>
          <h2 className="font-heading text-xl">Contacts</h2>
          {data.career_contacts.map((item) => line(item.id, item.name, [item.organization, item.email, item.notes].filter(Boolean).join(" · "), () => setOpen({ kind: "contact", row: item })))}
          <Button className="mt-3" variant="soft" onClick={() => setOpen({ kind: "contact" })}>+ Add contact</Button>
        </Card>
      </div>
      {open?.kind === "application" ? (
        <FormSheet
          title={open.row ? "Edit application" : "Add application"}
          onClose={close}
          start={open.row ? { role: open.row.role, organization: open.row.organization, status: open.row.status, follow_up: open.row.follow_up ?? "", contact: open.row.contact, notes: open.row.notes } : { follow_up: addDays(today, 7) }}
          fields={[{ key: "organization", label: "Organization", required: true }, { key: "role", label: "Role", required: true }, { key: "status", label: "Where it stands", type: "select", options: STAGES }, { key: "follow_up", label: "Follow up on (optional)", type: "date" }, { key: "contact", label: "Contact (optional)" }, { key: "notes", label: "Notes (optional)", type: "textarea" }]}
          onSave={(values) => update((draft) => save(draft.applications, open.row?.id, { organization: values.organization, role: values.role, status: values.status as ApplicationStatus, applied_on: open.row?.applied_on ?? today, follow_up: values.follow_up || null, contact: values.contact, notes: values.notes, updated_at: nowIso() }))}
          onDelete={open.row ? () => update((draft) => { draft.applications = draft.applications.filter((row) => row.id !== open.row!.id); }) : undefined}
          deleteLabel="Delete application"
        />
      ) : null}
      {open?.kind === "goal" ? (
        <FormSheet
          title={open.row ? "Edit career goal" : "Add career goal"}
          onClose={close}
          start={open.row ? { title: open.row.title, notes: open.row.notes, date: open.row.target_date ?? "" } : {}}
          fields={[{ key: "title", label: "Career goal", required: true }, { key: "date", label: "By when (optional)", type: "date" }, { key: "notes", label: "Notes (optional)", type: "textarea" }]}
          onSave={(values) => update((draft) => save(draft.career_goals, open.row?.id, { title: values.title, notes: values.notes, target_date: values.date || null, updated_at: nowIso() }))}
          onDelete={open.row ? () => update((draft) => { draft.career_goals = draft.career_goals.filter((row) => row.id !== open.row!.id); }) : undefined}
          deleteLabel="Delete goal"
        />
      ) : null}
      {open?.kind === "credential" ? (
        <FormSheet
          title={open.row ? "Edit certificate" : "Add certificate"}
          onClose={close}
          start={open.row ? { name: open.row.name, issued: open.row.issued ?? "", expires: open.row.expires ?? "" } : {}}
          fields={[{ key: "name", label: "Name", required: true }, { key: "issued", label: "Date you got it (optional)", type: "date" }, { key: "expires", label: "Expires (optional)", type: "date" }]}
          onSave={(values) => update((draft) => save(draft.credentials, open.row?.id, { name: values.name, issued: values.issued || null, expires: values.expires || null, updated_at: nowIso() }))}
          onDelete={open.row ? () => update((draft) => { draft.credentials = draft.credentials.filter((row) => row.id !== open.row!.id); }) : undefined}
          deleteLabel="Delete certificate"
        />
      ) : null}
      {open?.kind === "contact" ? (
        <FormSheet
          title={open.row ? "Edit contact" : "Add contact"}
          onClose={close}
          start={open.row ? { name: open.row.name, organization: open.row.organization, email: open.row.email, notes: open.row.notes } : {}}
          fields={[{ key: "name", label: "Contact name", required: true }, { key: "organization", label: "Where they work (optional)" }, { key: "email", label: "Email (optional)" }, { key: "notes", label: "Notes (optional)", type: "textarea" }]}
          onSave={(values) => update((draft) => save(draft.career_contacts, open.row?.id, { name: values.name, organization: values.organization, email: values.email, notes: values.notes, updated_at: nowIso() }))}
          onDelete={open.row ? () => update((draft) => { draft.career_contacts = draft.career_contacts.filter((row) => row.id !== open.row!.id); }) : undefined}
          deleteLabel="Delete contact"
        />
      ) : null}
    </div>
  );
}
