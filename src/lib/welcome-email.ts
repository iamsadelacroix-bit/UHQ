import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderWelcomeEmail, siteUrl, supportAddress } from "./welcome-render";

const FROM = "Life HQ <hello@uheadquarters.com>";
const SUBJECT = "Welcome to Life HQ";

export function welcomeEmailHtml(openUrl = `${siteUrl()}/today`): string {
  const template = readFileSync(join(process.cwd(), "supabase/templates/welcome.html"), "utf8");
  return renderWelcomeEmail(template, { supportEmail: supportAddress(), openUrl });
}

export function welcomeEmailText(openUrl = `${siteUrl()}/today`): string {
  return [
    "Welcome to Life HQ.",
    "",
    "Life HQ is your whole life in one gorgeous place: plans, routines, wellness, money, and the little notes that keep a week feeling kind.",
    "",
    "How to use it:",
    "1. Set up Today and your routines.",
    "2. Plan your week.",
    "3. Log water, meals, and mood.",
    "4. Track money and paydays.",
    "5. Add appointments.",
    "6. Ask the AI life coach, then make it yours in Design Studio with themes and stickers.",
    "",
    "On iPhone, open Life HQ in Safari, tap Share, then Add to Home Screen.",
    "On a Mac, open Life HQ in Safari, choose File, then Add to Dock. On Windows, install it from Chrome or Edge.",
    `Need help? Write to ${supportAddress()}.`,
    "",
    `Open Life HQ: ${openUrl}`,
  ].join("\n");
}

export async function sendWelcomeEmail(email: string): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) return { ok: true, skipped: true };
  const openUrl = `${siteUrl()}/today`;
  const endpoint = (process.env.RESEND_API_URL?.trim() || "https://api.resend.com").replace(/\/$/, "");
  try {
    const response = await fetch(`${endpoint}/emails`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `welcome-${email}`,
      },
      body: JSON.stringify({
        from: FROM,
        to: [email],
        reply_to: supportAddress(),
        subject: SUBJECT,
        html: welcomeEmailHtml(openUrl),
        text: welcomeEmailText(openUrl),
      }),
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error("Welcome email failed", response.status, detail.slice(0, 300));
      return { ok: false, error: `Resend returned ${response.status}` };
    }
    return { ok: true };
  } catch (error) {
    console.error("Welcome email failed", error instanceof Error ? error.message : "unknown error");
    return { ok: false, error: "Welcome email failed" };
  }
}
