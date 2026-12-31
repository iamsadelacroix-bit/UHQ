"use client";

import { Button } from "./ui";

/** Asks before anything is sent to the AI. Each kind of thing is asked about once, on its own. */
export function AiConsent({ children, onAgree }: { children: React.ReactNode; onAgree: () => void }) {
  return (
    <div className="rounded-2xl border border-[var(--line)] p-3">
      <p className="text-sm text-[var(--muted)]">{children} <a className="text-[var(--brand)]" href="/privacy">Privacy Policy</a></p>
      <Button variant="soft" className="mt-2" onClick={onAgree}>I agree, use AI</Button>
    </div>
  );
}
