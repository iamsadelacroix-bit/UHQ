import { LegalShell } from "@/components/legal-shell";
import { supportEmail } from "@/lib/legal";

export const dynamic = "force-dynamic";

export default function SupportPage() {
  const email = supportEmail();
  return (
    <LegalShell title="Support">
      <p>Life HQ support can help with sign-up, sign-in, optional family invites, exports, and account deletion.</p>
      <p>{email ? <>Email <a className="font-medium text-[var(--brand)]" href={`mailto:${email}`}>{email}</a>.</> : "A support email has not been configured yet. Ask the Life HQ owner to set SUPPORT_EMAIL."}</p>
      <p>You can also download your data or delete your account from Settings after you sign in.</p>
      <h2 className="font-heading text-2xl text-[var(--ink)]">Put Life HQ on your computer</h2>
      <p>Life HQ can live on a MacBook, iMac, or Windows laptop the same way it sits on an iPhone Home Screen.</p>
      <p>In Chrome or Edge, open Settings and choose Install Life HQ. You can also use the browser menu and choose Install app.</p>
      <p>In Safari on a Mac, choose File, then Add to Dock.</p>
      <p>On iPhone, open Life HQ in Safari, tap Share, then Add to Home Screen.</p>
      <p>If you are in danger or thinking about suicide, call or text 988 in the US, or contact local emergency services. Support email is not a crisis service.</p>
    </LegalShell>
  );
}
