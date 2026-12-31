"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch as send, apiGet } from "@/lib/api-client";
import { createClient } from "@/lib/supabase/client";
import { useLife } from "@/lib/store";
import { starterThemes } from "@/lib/prefs";
import { applyPack } from "@/lib/starter-packs";
import { Button, Card, Field, inputClass } from "../ui";
import { LegalLinks } from "../legal-links";
import { StarterPacks } from "../starter-packs";
import { Turnstile } from "../turnstile";
import { ResendVerification } from "../check-email";

/** Without a signal the request itself fails, so answer in words instead of doing nothing. */
function apiFetch(path: string, init: RequestInit) {
  return send(path, init).catch(() => Response.json({ error: "No connection. Try again when you are online." }, { status: 503 }));
}

export function SignInScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<"demo" | "production" | "blocked" | null>(null);
  const [googleSignIn, setGoogleSignIn] = useState(false);
  const [message, setMessage] = useState("");
  const [reason, setReason] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [needsVerify, setNeedsVerify] = useState(false);
  const onToken = useCallback((token: string) => setCaptchaToken(token), []);

  useEffect(() => {
    let cancelled = false;
    void apiGet<{ mode?: "demo" | "production" | "blocked"; reason?: string; googleSignIn?: boolean }>("/api/mode").then((payload) => {
      if (cancelled) return;
      setMode(payload.mode ?? "demo");
      setGoogleSignIn(Boolean(payload.googleSignIn));
      setReason(payload.reason ?? "");
      const error = new URLSearchParams(window.location.search).get("error");
      if (error === "private") setMessage("This account is not active.");
      if (error === "confirm") {
        setNeedsVerify(true);
        setMessage("Please verify your email first.");
      }
      if (error === "signin") setMessage("Sign-in didn't finish. Try again.");
    }).catch(() => {
      if (cancelled) return;
      setMessage("Sign-in is busy. Wait a few minutes and try again.");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function passwordSignIn() {
    setMessage("");
    setNeedsVerify(false);
    const response = await apiFetch("/api/auth/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, captchaToken }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const unconfirmed = payload.code === "unconfirmed" || String(payload.error ?? "").toLowerCase().includes("verify your email");
      setNeedsVerify(unconfirmed);
      return setMessage(unconfirmed ? "Please verify your email first." : (payload.error ?? "Sign-in didn't finish. Try again."));
    }
    window.location.assign("/today");
  }

  async function sendCode() {
    setMessage("");
    const response = await apiFetch("/api/auth/otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) return setMessage(payload.error ?? "That didn't send. Try again.");
    setCodeSent(true);
    setMessage(payload.message ?? "If that email has an account, a code is on its way.");
  }

  async function verifyCode() {
    setMessage("");
    const response = await apiFetch("/api/auth/otp/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, token: code }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) return setMessage(payload.error ?? "Sign-in didn't finish. Try again.");
    window.location.assign("/today");
  }

  async function google() {
    const supabase = createClient();
    if (!supabase) return setMessage("Sign-in didn't finish. Try again.");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) setMessage("Sign-in didn't finish. Try again.");
  }

  return (
    <main className="mx-auto grid min-h-screen max-w-md place-items-center p-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <Card className="w-full">
        <img src="/icons/icon-192.png" alt="" className="mx-auto h-16 w-16 rounded-3xl" />
        <h1 className="font-heading mt-4 text-center text-4xl">Life HQ</h1>
        <p className="mt-2 text-center text-sm text-[var(--muted)]">Your tasks, plans, money notes and wellness check-ins in one private place.</p>
        {mode === "blocked" ? <p className="mt-4 text-sm">{reason}</p> : null}
        {mode === "demo" ? (
          <Button className="mt-6 w-full" onClick={() => router.push("/today")}>Continue in demo</Button>
        ) : null}
        {mode === "production" ? (
          <form className="mt-6 grid gap-3" onSubmit={(event) => { event.preventDefault(); void passwordSignIn(); }}>
            <Field label="Email"><input className={inputClass} type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} /></Field>
            <Field label="Password"><input className={inputClass} type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} /></Field>
            <Turnstile onToken={onToken} />
            <Button type="submit" className="w-full">Sign in</Button>
            <Button type="button" variant="soft" className="w-full" onClick={() => void sendCode()}>Email me a code</Button>
            {codeSent ? (
              <>
                <Field label="6-digit code"><input className={inputClass} inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(event) => setCode(event.target.value)} /></Field>
                <Button type="button" variant="ghost" className="w-full" onClick={() => void verifyCode()}>Use code</Button>
              </>
            ) : null}
            {googleSignIn ? <Button type="button" variant="ghost" className="w-full" onClick={() => void google()}>Continue with Google</Button> : null}
            <a className="text-center text-sm font-medium text-[var(--brand)]" href="/sign-up">Create an account</a>
            <a className="text-center text-sm font-medium text-[var(--brand)]" href="/forgot">Forgot password?</a>
          </form>
        ) : null}
        {message ? <p className="mt-3 text-sm" role={needsVerify ? "alert" : "status"}>{message}</p> : null}
        {needsVerify ? (
          <div className="mt-3">
            <ResendVerification email={email} />
          </div>
        ) : null}
        <div className="mt-4"><LegalLinks /></div>
      </Card>
    </main>
  );
}

export function SetupScreen() {
  const { data, update, canWrite, mode, ready, error } = useLife();
  const router = useRouter();
  const step = data.settings.setup_step;
  const steps = ["Name", "Look", "Hubs", "Finish"];
  const [pack, setPack] = useState("");

  function next(withPack = true) {
    update((draft) => {
      if (draft.settings.setup_step >= steps.length - 1) {
        if (withPack) applyPack(draft, pack);
        draft.settings.setup_completed = true;
      } else {
        draft.settings.setup_step += 1;
      }
    });
    if (step >= steps.length - 1) router.push("/today");
  }

  if (!ready || (mode === "production" && !canWrite && !error)) {
    return <main className="mx-auto grid min-h-screen max-w-lg place-items-center p-6">Loading your Life HQ…</main>;
  }
  if (mode === "production" && !canWrite) {
    return <main className="mx-auto grid min-h-screen max-w-lg place-items-center p-6 text-center"><p>{error || "Sign in to set up Life HQ."}</p></main>;
  }

  return (
    <main className="mx-auto max-w-lg p-6">
      <h1 className="font-heading text-4xl">Set up Life HQ</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">Step {step + 1} of {steps.length}: {steps[step]}. You can skip anything.</p>
      <Card className="mt-4 grid gap-3">
        {step === 0 ? <Field label="Name to greet"><input className={inputClass} value={data.settings.display_name} onChange={(e) => update((draft) => { draft.settings.display_name = e.target.value; })} /></Field> : null}
        {step === 1 ? (
          <div className="grid gap-2">
            <p className="text-sm">Pick a starting look. You can change it later in Design Studio.</p>
            {starterThemes().map((theme) => (
              <button
                key={theme.name}
                className="press flex items-center justify-between rounded-2xl border border-[var(--line)] px-3 py-3 text-left"
                style={{ background: theme.design.colors.background }}
                onClick={() => update((draft) => { draft.settings.prefs.design = { ...theme.design, colors: { ...theme.design.colors } }; })}
              >
                <span className="text-sm font-medium">{theme.name}</span>
                <span className="flex gap-1">
                  {[theme.design.colors.primary, theme.design.colors.secondary, theme.design.colors.accent].map((color) => <span key={color} className="h-4 w-4 rounded-full" style={{ background: color }} />)}
                </span>
              </button>
            ))}
          </div>
        ) : null}
        {step === 2 ? (
          <div className="grid gap-2">
            <p className="text-sm">Choose the hubs you want close by. The rest stay in Hubs.</p>
            {["money", "home", "appointments", "beauty", "vision", "coach"].map((id) => (
              <label key={id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={!data.settings.prefs.hiddenTabs.includes(id)} onChange={() => update((draft) => {
                  const hidden = draft.settings.prefs.hiddenTabs;
                  draft.settings.prefs.hiddenTabs = hidden.includes(id) ? hidden.filter((item) => item !== id) : [...hidden, id];
                })} />
                {data.settings.prefs.hubs[id]?.name ?? id}
              </label>
            ))}
          </div>
        ) : null}
        {step === 3 ? (
          <div className="grid gap-3">
            <p className="text-sm">Want a head start? Pick one and your habits and morning routine are ready. You can change any of it later.</p>
            <StarterPacks chosen={pack} onPick={(id) => setPack(pack === id ? "" : id)} />
            <p className="text-sm text-[var(--muted)]">Your pages, stickers, and look stay on this account only.</p>
          </div>
        ) : null}
        <div className="flex gap-2">
          <Button onClick={() => next()}>{step === steps.length - 1 ? "Finish" : "Continue"}</Button>
          <Button variant="ghost" onClick={() => next(false)}>Skip for now</Button>
        </div>
      </Card>
    </main>
  );
}
