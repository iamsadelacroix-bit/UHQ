"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, Card, Field, inputClass } from "@/components/ui";
import { LegalLinks } from "@/components/legal-links";
import { Turnstile } from "@/components/turnstile";
import { apiFetch, apiGet } from "@/lib/api-client";

export default function ForgotPage() {
  const [mode, setMode] = useState<"demo" | "production" | "blocked" | null>(null);
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const onToken = useCallback((token: string) => setCaptchaToken(token), []);

  useEffect(() => {
    void apiGet<{ mode?: "demo" | "production" | "blocked" }>("/api/mode").then((payload) => setMode(payload.mode ?? "demo"));
  }, []);

  async function send() {
    setBusy(true);
    setMessage("");
    const response = await apiFetch("/api/auth/forgot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, captchaToken }),
    });
    const payload = await response.json().catch(() => ({}));
    setBusy(false);
    if (!response.ok) {
      setSent(false);
      setMessage(payload.error ?? "Could not send a reset link.");
      return;
    }
    setSent(true);
    setMessage(payload.message ?? "If this email has an account, a reset link was sent.");
  }

  return (
    <main className="mx-auto grid min-h-screen max-w-md place-items-center p-6">
      <Card className="grid w-full gap-3">
        <h1 className="font-heading text-4xl">Forgot password</h1>
        {mode === "demo" ? <p className="text-sm">Demo mode has no password. Continue from the sign-in screen.</p> : null}
        {mode === "production" ? (
          <>
            <p className="text-sm text-[var(--muted)]">Life HQ emails a reset link through Supabase. Open the link in this same browser. If you joined a family group and the email does not arrive, the family admin can issue a reset code.</p>
            <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); void send(); }}>
              <Field label="Email"><input className={inputClass} type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} /></Field>
              <Turnstile onToken={onToken} />
              <Button type="submit" disabled={busy}>{busy ? "Sending…" : "Email a reset link"}</Button>
            </form>
          </>
        ) : null}
        {message ? <p className={`text-sm ${sent ? "text-[var(--ink)]" : ""}`} role="status">{message}</p> : null}
        <a className="text-center text-sm font-medium text-[var(--brand)]" href="/reset">Use an admin reset code</a>
        <a className="text-center text-sm text-[var(--muted)]" href="/sign-in">Back to sign in</a>
        <LegalLinks />
      </Card>
    </main>
  );
}
