"use client";

import { useCallback, useState } from "react";
import { Button, Card, Field, inputClass } from "@/components/ui";
import { CheckEmailScreen } from "@/components/check-email";
import { LegalLinks } from "@/components/legal-links";
import { Turnstile } from "@/components/turnstile";
import { apiFetch } from "@/lib/api-client";
import { signupErrorMessage } from "@/lib/auth-errors";

export default function SignUpPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [agree, setAgree] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const onToken = useCallback((token: string) => setCaptchaToken(token), []);

  async function signUp() {
    if (busy) return;
    setBusy(true);
    setError("");
    const response = await apiFetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, code, agree, captchaToken }),
    });
    const payload = await response.json().catch(() => ({}));
    setBusy(false);
    setCaptchaKey((value) => value + 1);
    setCaptchaToken("");
    if (!response.ok) {
      setError(signupErrorMessage(payload.error ?? "", response.status));
      return;
    }
    setSentTo(email.trim().toLowerCase());
  }

  if (sentTo) {
    return (
      <CheckEmailScreen
        email={sentTo}
        onStartOver={() => {
          setSentTo("");
          setPassword("");
          setError("");
        }}
      />
    );
  }

  return (
    <main className="mx-auto grid min-h-screen max-w-md place-items-center p-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <Card className="grid w-full gap-3">
        <h1 className="font-heading text-4xl">Create your Life HQ</h1>
        <p className="text-sm text-[var(--muted)]">Anyone 13 or older can create a private account. Confirm the email before signing in. A family invite is optional. No one else, including the admin, can open your pages.</p>
        <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); void signUp(); }}>
          <Field label="Email"><input className={inputClass} type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} /></Field>
          <Field label="Password"><input className={inputClass} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} /></Field>
          <Field label="Family invite (optional)"><input className={inputClass} value={code} onChange={(event) => setCode(event.target.value)} /></Field>
          <label className="flex items-start gap-2 text-sm">
            <input className="mt-1" type="checkbox" checked={agree} onChange={(event) => setAgree(event.target.checked)} />
            <span>I am at least 13, and I agree to the <a className="font-medium text-[var(--brand)]" href="/terms">Terms of Use</a> and the <a className="font-medium text-[var(--brand)]" href="/privacy">Privacy Policy</a>.</span>
          </label>
          <Turnstile key={captchaKey} onToken={onToken} />
          <Button type="submit" disabled={!agree || busy} aria-busy={busy}>{busy ? "Sending…" : "Create account"}</Button>
        </form>
        {error ? <p className="text-sm text-[var(--danger)]" role="alert">{error}</p> : null}
        <a className="text-center text-sm font-medium text-[var(--brand)]" href="/sign-in">Already have an account?</a>
        <LegalLinks />
      </Card>
    </main>
  );
}
