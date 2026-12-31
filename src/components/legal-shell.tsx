import { Card } from "@/components/ui";
import { LEGAL_UPDATED } from "@/lib/legal";
import { LegalLinks } from "@/components/legal-links";

export function LegalShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto min-h-screen max-w-2xl px-[max(1.25rem,env(safe-area-inset-left))] py-[max(1.5rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
      <Card className="grid gap-4">
        <p className="text-sm text-[var(--muted)]">Last updated {LEGAL_UPDATED}</p>
        <h1 className="font-heading text-4xl">{title}</h1>
        <div className="grid gap-3 text-sm leading-6">{children}</div>
        <LegalLinks />
        <a className="text-center text-sm text-[var(--muted)]" href="/sign-in">Back to sign in</a>
      </Card>
    </main>
  );
}
