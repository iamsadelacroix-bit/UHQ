"use client";

import { useState } from "react";
import { Button, Card } from "@/components/ui";
import { LegalLinks } from "@/components/legal-links";
import { apiFetch } from "@/lib/api-client";
import { LEGAL_VERSION } from "@/lib/legal";

export default function ConsentPage() {
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [message, setMessage] = useState("");

  async function save() {
    const response = await apiFetch("/api/consent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ terms, privacy, analytics, version: LEGAL_VERSION }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) return setMessage(payload.error ?? "Could not save that agreement.");
    window.localStorage.setItem("lifehq.analytics.consent", analytics ? "1" : "0");
    window.location.assign("/today");
  }

  return (
    <main className="mx-auto grid min-h-screen max-w-md place-items-center p-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <Card className="grid w-full gap-3">
        <h1 className="font-heading text-4xl">Please review</h1>
        <p className="text-sm text-[var(--muted)]">Life HQ needs your agreement to the current Terms of Use and Privacy Policy before you continue.</p>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={terms} onChange={(event) => setTerms(event.target.checked)} />
          <span>I agree to the <a className="text-[var(--brand)]" href="/terms">Terms of Use</a>.</span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={privacy} onChange={(event) => setPrivacy(event.target.checked)} />
          <span>I agree to the <a className="text-[var(--brand)]" href="/privacy">Privacy Policy</a>.</span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={analytics} onChange={(event) => setAnalytics(event.target.checked)} />
          <span>Optional: share anonymous usage and error reports. This stays off unless you check it.</span>
        </label>
        <Button onClick={() => void save()} disabled={!terms || !privacy}>Agree and continue</Button>
        {message ? <p className="text-sm" role="status">{message}</p> : null}
        <LegalLinks />
      </Card>
    </main>
  );
}
