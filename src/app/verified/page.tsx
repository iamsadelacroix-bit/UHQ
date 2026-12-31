"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { Button, Card } from "@/components/ui";
import { ResendVerification } from "@/components/check-email";
import { LegalLinks } from "@/components/legal-links";
import { createClient } from "@/lib/supabase/client";

function VerifiedScreen() {
  const params = useSearchParams();
  const linkError = params.get("error") === "link";
  const [ready, setReady] = useState(linkError);
  const [email, setEmail] = useState("");
  const [ok, setOk] = useState(false);

  useEffect(() => {
    if (linkError) return;
    const supabase = createClient();
    if (!supabase) {
      queueMicrotask(() => setReady(true));
      return;
    }
    void supabase.auth.getUser().then(({ data }) => {
      const user = data.user;
      const confirmed = Boolean(user?.email_confirmed_at || user?.confirmed_at);
      setOk(Boolean(user && confirmed));
      setEmail(user?.email ?? "");
      setReady(true);
    });
  }, [linkError]);

  if (!ready) {
    return <main className="mx-auto grid min-h-screen max-w-md place-items-center p-6">Checking this verification link…</main>;
  }

  if (!ok) {
    return (
      <main className="mx-auto grid min-h-screen max-w-md place-items-center p-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <Card className="grid w-full gap-4 text-center">
          <div aria-live="polite" role="status">
            <h1 className="font-heading text-4xl">This link did not work</h1>
            <p className="mt-3 text-base">This verification link is missing, expired, or already used. Request a new email and open it in this same browser.</p>
          </div>
          <ResendVerification askEmail email={email} />
          <a className="text-sm font-medium text-[var(--brand)]" href="/sign-up">Create an account</a>
          <a className="text-sm text-[var(--muted)]" href="/sign-in">Back to sign in</a>
          <LegalLinks />
        </Card>
      </main>
    );
  }

  return (
    <main className="mx-auto grid min-h-screen max-w-md place-items-center p-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <Card className="grid w-full gap-4 text-center">
        <div className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-[var(--sage-soft)] text-[var(--sage-deep)]" aria-hidden>
          <CheckCircle2 size={48} strokeWidth={1.6} />
        </div>
        <div aria-live="polite" role="status">
          <h1 className="font-heading text-4xl">Email verified — your account is ready! 🎉</h1>
          <p className="mt-3 text-base">Your private Life HQ is set up. Next you can finish a short welcome, or go straight in.</p>
        </div>
        <Button className="w-full" onClick={() => window.location.assign("/today")}>Let&apos;s go</Button>
        <LegalLinks />
      </Card>
    </main>
  );
}

export default function VerifiedPage() {
  return (
    <Suspense fallback={<main className="mx-auto grid min-h-screen max-w-md place-items-center p-6">Checking this verification link…</main>}>
      <VerifiedScreen />
    </Suspense>
  );
}
