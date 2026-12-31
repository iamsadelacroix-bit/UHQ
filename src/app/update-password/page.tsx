"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button, Card, Field, inputClass } from "@/components/ui";
import { apiFetch } from "@/lib/api-client";
import { PASSWORD_RULES, passwordProblem } from "@/lib/password";
import { createClient } from "@/lib/supabase/client";

function UpdatePasswordForm() {
  const params = useSearchParams();
  const linkError = params.get("error") === "link";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [ready, setReady] = useState(false);
  const [allowed, setAllowed] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (linkError) return;
    const supabase = createClient();
    if (!supabase) {
      queueMicrotask(() => {
        setMessage("Password reset is unavailable.");
        setReady(true);
      });
      return;
    }
    void supabase.auth.getSession().then(({ data }) => {
      if (!data.session) {
        setMessage("This reset link is missing or expired. Request a new one.");
        setAllowed(false);
      } else {
        setAllowed(true);
      }
      setReady(true);
    });
  }, [linkError]);

  async function save() {
    const problem = passwordProblem(password, confirm);
    if (problem) {
      setSaved(false);
      setMessage(problem);
      return;
    }
    const response = await apiFetch("/api/auth/password/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password, confirm }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      setSaved(false);
      setMessage(payload.error ?? "Could not save the new password.");
      return;
    }
    setSaved(true);
    setMessage("Password updated. You can keep using Life HQ, or sign in again with the new password.");
  }

  return (
    <main className="mx-auto grid min-h-screen max-w-md place-items-center p-6">
      <Card className="grid w-full gap-3">
        <h1 className="font-heading text-4xl">Choose a new password</h1>
        <p className="text-sm text-[var(--muted)]">{PASSWORD_RULES}</p>
        {!linkError && !ready ? <p className="text-sm">Checking this reset link…</p> : null}
        {ready && allowed && !saved ? (
          <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); void save(); }}>
            <Field label="New password"><input className={inputClass} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} /></Field>
            <Field label="Confirm password"><input className={inputClass} type="password" autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} /></Field>
            <Button type="submit">Save password</Button>
          </form>
        ) : null}
        {linkError ? <p className="text-sm" role="status">This reset link is missing, expired, or was opened in a different browser. Request a new link and open it here.</p> : null}
        {!linkError && message ? <p className="text-sm" role="status">{message}</p> : null}
        {saved ? <a className="text-center text-sm font-medium text-[var(--brand)]" href="/today">Continue to Life HQ</a> : null}
        <a className="text-center text-sm text-[var(--muted)]" href="/forgot">Request a new link</a>
        <a className="text-center text-sm text-[var(--muted)]" href="/reset">Use an admin reset code</a>
      </Card>
    </main>
  );
}

export default function UpdatePasswordPage() {
  return (
    <Suspense fallback={<main className="mx-auto grid min-h-screen max-w-md place-items-center p-6">Checking this reset link…</main>}>
      <UpdatePasswordForm />
    </Suspense>
  );
}
