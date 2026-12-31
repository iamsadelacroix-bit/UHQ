import { LegalShell } from "@/components/legal-shell";
import { supportEmail } from "@/lib/legal";

export const dynamic = "force-dynamic";

export default function PrivacyPage() {
  const email = supportEmail();
  return (
    <LegalShell title="Privacy Policy">
      <p>Life HQ is a private dashboard. Anyone 13 or older can create an account. This policy explains what the app collects, why, and the choices you have.</p>
      <h2 className="font-heading text-2xl">What is collected</h2>
      <p>Account email, a password hash held by the sign-in service, and the Life HQ records you save: tasks, plans, wellness check-ins, money notes, documents you upload, design choices, and coach messages. The app also stores the Terms and Privacy version you accepted, and the time of that acceptance.</p>
      <h2 className="font-heading text-2xl">Why</h2>
      <p>The data is used to show your own Life HQ, keep every account separate, send optional briefing notifications, and answer coach questions you choose to send.</p>
      <h2 className="font-heading text-2xl">Where it is stored</h2>
      <p>Production data is stored in Supabase. The app is hosted on Vercel. Demo mode keeps sample data only in the browser on that device. Each signed-in account can read only its own records.</p>
      <h2 className="font-heading text-2xl">Third parties</h2>
      <p>Anthropic, which makes the Claude AI model, receives a coach message and the Life HQ context you allowed, only when you ask the coach a question. If you agree to AI sorting for voice notes, those words also go to Anthropic so they can be sorted into entries; without that, they are sorted on your device. If you agree to photo logging, a receipt or meal photo you choose goes to Anthropic to be read, and Life HQ does not store the photo. If you agree to AI for vision statements, your answers to the three questions go to Anthropic; without that, the statements are written on your device. When you search for a vision board picture, Pexels receives the words you search, but not who you are. When you tap the microphone, your phone or browser turns your speech into text, and its maker, such as Apple or Google, may process the audio. Life HQ never receives or keeps the recording. If you connect a bank, you sign in through Plaid, which sends Life HQ your account names, balances, and transactions. Life HQ never receives your bank password, and you can disconnect from the Money page. PostHog receives anonymous usage and error reports only after you turn analytics on. PostHog does not start before that consent, and Life HQ does not track you across other companies’ apps or websites. Cloudflare Turnstile may check that a sign-up, sign-in, or password reset is not automated. Google is used only if the admin connects Gmail or Calendar, or if Google sign-in is turned on.</p>
      <h2 className="font-heading text-2xl">Retention, export, and deletion</h2>
      <p>Records stay until you delete them or delete the account. Settings can download your data and permanently delete the account, the sign-in, and the stored records.</p>
      <h2 className="font-heading text-2xl">Your rights</h2>
      <p>You can ask to access, correct, export, or delete your personal data, and you can opt out of analytics. California and GDPR-style requests can be sent to the support contact. Life HQ does not sell personal data.</p>
      <h2 className="font-heading text-2xl">Children</h2>
      <p>Life HQ is not directed at children under 13, and it does not knowingly collect their data. You must be at least 13 to create an account.</p>
      <h2 className="font-heading text-2xl">Contact</h2>
      <p>{email ? <>Questions can be sent to <a className="text-[var(--brand)]" href={`mailto:${email}`}>{email}</a>.</> : "A support email has not been configured yet."}</p>
    </LegalShell>
  );
}
