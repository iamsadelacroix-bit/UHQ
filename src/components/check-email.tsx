"use client";

import { Mail } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Button, Card, Field, inputClass } from "@/components/ui";
import { LegalLinks } from "@/components/legal-links";
import { Turnstile } from "@/components/turnstile";
import { apiFetch } from "@/lib/api-client";
import { captchaRequired } from "@/lib/captcha";

const COOLDOWN_MS = 60_000;

export function ResendVerification({
  email,
  askEmail = false,
  startCooldown = false,
}: {
  email?: string;
  askEmail?: boolean;
  startCooldown?: boolean;
}) {
  const [typed, setTyped] = useState(email ?? "");
  const address = askEmail ? typed : (email ?? typed);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [until, setUntil] = useState(() => (startCooldown ? Date.now() + COOLDOWN_MS : 0));
  const [now, setNow] = useState(() => Date.now());
  const onToken = useCallback((token: string) => setCaptchaToken(token), []);
  const left = Math.max(0, Math.ceil((until - now) / 1000));

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);

  async function resend() {
    const target = address.trim().toLowerCase();
    if (!target.includes("@") || left > 0 || busy) return;
    setBusy(true);
    setMessage("");
    const response = await apiFetch("/api/auth/resend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: target, captchaToken }),
    });
    const payload = await response.json().catch(() => ({}));
    setBusy(false);
    setCaptchaKey((value) => value + 1);
    setCaptchaToken("");
    if (!response.ok) {
      setMessage(payload.error ?? "Could not resend that email.");
      return;
    }
    setUntil(Date.now() + COOLDOWN_MS);
    setNow(Date.now());
    setMessage(payload.message ?? "A new verification email was sent.");
  }

  return (
    <div className="grid gap-3">
      {askEmail ? (
        <Field label="Email">
          <input className={inputClass} type="email" autoComplete="username" value={typed} onChange={(event) => setTyped(event.target.value)} />
        </Field>
      ) : null}
      {captchaRequired() ? <Turnstile key={captchaKey} onToken={onToken} /> : null}
      <Button className="w-full" disabled={busy || left > 0 || !address.includes("@")} onClick={() => void resend()}>
        {busy ? "Sending…" : left > 0 ? `Resend email (${left}s)` : "Resend email"}
      </Button>
      {message ? <p className="text-sm" role="status">{message}</p> : null}
    </div>
  );
}

export function CheckEmailScreen({
  email,
  onStartOver,
}: {
  email: string;
  onStartOver: () => void;
}) {
  return (
    <main className="mx-auto grid min-h-screen max-w-md place-items-center p-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <Card className="grid w-full gap-4 text-center">
        <div className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-[var(--brand-soft)] text-[var(--brand)]" aria-hidden>
          <Mail size={48} strokeWidth={1.6} />
        </div>
        <div aria-live="polite" role="status">
          <h1 className="font-heading text-4xl">Verification email sent!</h1>
          <p className="mt-3 text-base">We sent a link to {email}. Tap it to finish setting up your account.</p>
        </div>
        <p className="text-sm text-[var(--muted)]">Check spam and Promotions if you do not see it. The email comes from noreply@uheadquarters.com.</p>
        <p className="text-sm text-[var(--muted)]">Open the link in this same browser.</p>
        <ResendVerification email={email} startCooldown />
        <a
          className="tap press inline-flex items-center justify-center rounded-2xl border border-[var(--line)] px-4 py-2 text-sm font-medium"
          href="https://mail.google.com/mail/u/0/#inbox"
          target="_blank"
          rel="noreferrer"
        >
          Open Gmail
        </a>
        <button className="text-sm font-medium text-[var(--brand)]" type="button" onClick={onStartOver}>
          Wrong email? Start over
        </button>
        <LegalLinks />
      </Card>
    </main>
  );
}
