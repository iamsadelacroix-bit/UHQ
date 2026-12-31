import { LegalShell } from "@/components/legal-shell";
import { supportEmail } from "@/lib/legal";

export const dynamic = "force-dynamic";

export default function TermsPage() {
  const email = supportEmail();
  return (
    <LegalShell title="Terms of Use">
      <p>These terms are the license to use Life HQ. By creating an account or continuing after an update, you agree to them and to the Privacy Policy. You must be at least 13 years old.</p>
      <h2 className="font-heading text-2xl">Accounts</h2>
      <p>Anyone 13 or older can create their own account. An invite is not required. Confirm your email before signing in. Each account is private. Do not try to open another person’s data, share reset codes, upload unlawful material, or disrupt the service.</p>
      <h2 className="font-heading text-2xl">Optional family groups</h2>
      <p>The admin can create a family group and invite people if they want. Joining a family group does not let the admin open another member’s Life HQ pages. Admin tools apply only to that family group. Each person is responsible for the records they save. A reset code can sign in as that member, so it should be shared only when that person asks.</p>
      <h2 className="font-heading text-2xl">AI coach</h2>
      <p>Life Coach is AI. Its answers are not medical, financial, or legal advice. It can be wrong. It will not change your records unless you confirm the change in the app. If you are in crisis, contact local emergency services or, in the US, call or text 988.</p>
      <h2 className="font-heading text-2xl">Your data</h2>
      <p>You can export your data and delete your account in Settings. Deletion is permanent.</p>
      <h2 className="font-heading text-2xl">Contact</h2>
      <p>{email ? <>Questions can be sent to <a className="text-[var(--brand)]" href={`mailto:${email}`}>{email}</a>.</> : "A support email has not been configured yet."}</p>
    </LegalShell>
  );
}
