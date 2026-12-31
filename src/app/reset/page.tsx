"use client";

import { useState } from "react";
import { Button, Card, Field, inputClass } from "@/components/ui";
import { LegalLinks } from "@/components/legal-links";
import { apiFetch } from "@/lib/api-client";

export default function ResetPage() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  async function reset() {
    const response = await apiFetch("/api/auth/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, code, password }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) return setMessage(payload.error ?? "Could not reset the password.");
    window.location.assign("/sign-in");
  }

  return (
    <main className="mx-auto grid min-h-screen max-w-md place-items-center p-6">
      <Card className="grid w-full gap-3">
        <h1 className="font-heading text-4xl">Reset password</h1>
        <p className="text-sm text-[var(--muted)]">This is the fallback if the email reset link does not arrive. Ask the admin for a reset code. A reset code can sign in as you, so only use one you asked for. After a reset, Life HQ shows a notice the next time you open the app.</p>
        <Field label="Email"><input className={inputClass} type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></Field>
        <Field label="Reset code"><input className={inputClass} value={code} onChange={(event) => setCode(event.target.value)} /></Field>
        <Field label="New password"><input className={inputClass} type="password" value={password} onChange={(event) => setPassword(event.target.value)} /></Field>
        <Button onClick={() => void reset()}>Save password</Button>
        {message ? <p className="text-sm">{message}</p> : null}
        <a className="text-center text-sm font-medium text-[var(--brand)]" href="/forgot">Forgot password?</a>
        <LegalLinks />
      </Card>
    </main>
  );
}
