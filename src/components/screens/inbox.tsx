"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { nowIso, uid } from "@/lib/ids";
import { apiSend } from "@/lib/api-client";
import { useLife } from "@/lib/store";
import { Button, Card, Empty, Field, PageTitle, inputClass } from "../ui";

export function InboxScreen() {
  const { data, mode } = useLife();
  const [query, setQuery] = useState("");
  const [showOther, setShowOther] = useState(false);
  const gmail = data.connections.find((item) => item.provider === "gmail");
  const filtered = useMemo(() => data.email_cache.filter((email) => `${email.sender} ${email.subject} ${email.snippet}`.toLowerCase().includes(query.toLowerCase())), [data.email_cache, query]);
  const important = filtered.filter((email) => email.important);
  const other = filtered.filter((email) => !email.important);

  if (mode !== "demo" && gmail?.status !== "connected" && !data.email_cache.length) {
    return (
      <div>
        <PageTitle title="Inbox" />
        <Empty title="Important mail can land here ✨ Connect Gmail when you want Life HQ to watch for it." action={<Link href="/settings"><Button>+ Add now</Button></Link>} />
      </div>
    );
  }

  return (
    <div>
      <PageTitle title="Inbox" subtitle={mode === "demo" ? "Sample mail for demo mode." : "Important mail first."} />
      {gmail?.status === "error" ? <p className="mb-3 text-sm">Reconnect Gmail in Settings. Other hubs still work.</p> : null}
      <input className={`${inputClass} mb-4`} placeholder="Search mail" value={query} onChange={(e) => setQuery(e.target.value)} />
      {!important.length ? <Empty title="Inbox is calm ✨ Important mail will show up here when it arrives." /> : null}
      <div className="grid gap-2">
        {important.map((email) => (
          <Link key={email.id} href={`/inbox/${email.id}`} className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
            <p className="text-sm font-medium">{email.sender}</p>
            <p>{email.subject}</p>
            <p className="text-sm text-[var(--muted)]">{email.snippet}</p>
          </Link>
        ))}
      </div>
      <button className="mt-4 text-sm font-medium text-[var(--brand)]" onClick={() => setShowOther(!showOther)}>{showOther ? "Hide other mail" : "Show other recent mail"}</button>
      {showOther ? other.map((email) => (
        <Link key={email.id} href={`/inbox/${email.id}`} className="mt-2 block rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <p className="text-sm font-medium">{email.sender}</p>
          <p>{email.subject}</p>
        </Link>
      )) : null}
    </div>
  );
}

export function EmailScreen({ id }: { id: string }) {
  const { data, update } = useLife();
  const email = data.email_cache.find((item) => item.id === id);
  if (!email) return <Empty title="That note is not in this inbox. Head back and pick another." />;
  return (
    <div>
      <PageTitle title={email.subject} subtitle={`${email.sender} · ${email.date}`} />
      <Card>
        <p className="whitespace-pre-wrap text-sm leading-6">{email.body}</p>
        {email.attachments.length ? <p className="mt-3 text-sm text-[var(--muted)]">Attachments: {email.attachments.join(", ")}. Open them in Gmail.</p> : null}
        <div className="mt-4 flex gap-2">
          <Link href={`/inbox/${email.id}/reply`}><Button>Draft reply</Button></Link>
          <Button variant="ghost" onClick={() => update((draft) => {
            const item = draft.email_cache.find((row) => row.id === id);
            if (item) item.handled = true;
          })}>Mark handled</Button>
        </div>
      </Card>
    </div>
  );
}

export function ReplyScreen({ id }: { id: string }) {
  const { data, update, mode } = useLife();
  const email = data.email_cache.find((item) => item.id === id);
  const existing = data.reply_drafts.find((item) => item.email_id === id && item.status !== "sent");
  const [to, setTo] = useState(existing?.to ?? email?.sender_email ?? "");
  const [subject, setSubject] = useState(existing?.subject ?? (email ? `Re: ${email.subject}` : ""));
  const [body, setBody] = useState(existing?.body ?? "");
  const [confirm, setConfirm] = useState(false);
  const [status, setStatus] = useState(existing?.status ?? "draft");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");

  if (!email) return <Empty title="That note is not in this inbox. Head back and pick another." />;

  function saveDraft() {
    update((draft) => {
      const current = draft.reply_drafts.find((item) => item.email_id === id && item.status !== "sent");
      if (current) {
        current.to = to; current.subject = subject; current.body = body; current.updated_at = nowIso();
      } else {
        draft.reply_drafts.unshift({ id: uid(), email_id: id, to, subject, body, status: "draft", send_id: uid(), sent_at: null, updated_at: nowIso() });
      }
    });
    setMessage("Draft saved.");
  }

  async function send() {
    if (!to.trim() || !to.includes("@")) {
      setMessage("Add a valid recipient before sending.");
      return;
    }
    if (sending) return;
    setSending(true);
    const sendId = existing?.send_id ?? uid();
    if (mode === "demo") {
      update((draft) => {
        const current = draft.reply_drafts.find((item) => item.email_id === id) ?? {
          id: uid(), email_id: id, to, subject, body, status: "draft" as const, send_id: sendId, sent_at: null, updated_at: nowIso(),
        };
        current.status = "sent";
        current.sent_at = nowIso();
        current.to = to; current.subject = subject; current.body = body;
        if (!draft.reply_drafts.includes(current)) draft.reply_drafts.unshift(current);
      });
      setStatus("sent");
      setMessage("Sent in demo mode. No real email left this device.");
      setSending(false);
      setConfirm(false);
      return;
    }
    const response = await apiSend("/api/gmail/send", "POST", { to, subject, body, send_id: sendId, confirmed: true });
    if (!response.ok) {
      setMessage("Not sent. Try again.");
      setStatus("failed");
    } else {
      setStatus("sent");
      setMessage("Sent.");
    }
    setSending(false);
    setConfirm(false);
  }

  return (
    <div>
      <PageTitle title="Reply review" subtitle="Nothing is sent until you confirm the recipient and full message." />
      <Card className="grid gap-3">
        <Field label="To"><input className={inputClass} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        <Field label="Subject"><input className={inputClass} value={subject} onChange={(e) => setSubject(e.target.value)} /></Field>
        <Field label="Template">
          <select className={inputClass} defaultValue="" onChange={(e) => {
            const template = data.reply_templates.find((item) => item.id === e.target.value);
            if (template) setBody(template.body.replace("___", email.sender));
          }}>
            <option value="">Choose a template</option>
            {data.reply_templates.map((template) => <option key={template.id} value={template.id}>{template.title}</option>)}
          </select>
        </Field>
        <Field label="Message"><textarea className={`${inputClass} min-h-40`} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={saveDraft}>Save draft</Button>
          <Button disabled={status === "sent" || sending} onClick={() => setConfirm(true)}>Send…</Button>
        </div>
        {message ? <p className="text-sm">{message}</p> : null}
      </Card>
      {confirm ? (
        <Card className="mt-4">
          <h2 className="font-heading text-xl">Confirm send</h2>
          <p className="mt-2 text-sm">To: {to}</p>
          <p className="text-sm">Subject: {subject}</p>
          <pre className="mt-2 whitespace-pre-wrap font-sans text-sm">{body}</pre>
          <div className="mt-3 flex gap-2">
            <Button disabled={sending} onClick={() => void send()}>Yes, send</Button>
            <Button variant="ghost" onClick={() => setConfirm(false)}>Keep editing</Button>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
