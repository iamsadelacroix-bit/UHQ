import "server-only";
import { NextResponse } from "next/server";
import { captchaRejected, captchaTokenFrom } from "@/lib/captcha";
import { productionReady, requestOrigin, supabasePublicConfigured } from "@/lib/config";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { createServerSupabase } from "@/lib/supabase/server";

const GENERIC = "If this email still needs verification, a new link was sent.";

export async function POST(request: Request) {
  if (!supabasePublicConfigured() || !productionReady().ok) {
    return NextResponse.json({ error: "Life HQ is closed until the admin is configured." }, { status: 503 });
  }
  if (!rateLimit(`resend:${clientIp(request)}`, 8, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many verification emails. Wait a few minutes and try again." }, { status: 429 });
  }
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const captchaToken = captchaTokenFrom(body);
  if (!email.includes("@")) return NextResponse.json({ error: "Enter the email for this account." }, { status: 400 });
  if (captchaRejected(captchaToken)) {
    return NextResponse.json({ error: "The bot check failed. Try again." }, { status: 400 });
  }
  const supabase = await createServerSupabase();
  if (!supabase) return NextResponse.json({ error: "Verification email is unavailable." }, { status: 503 });
  const resent = await supabase.auth.resend({
    type: "signup",
    email,
    options: {
      emailRedirectTo: `${requestOrigin(request)}/auth/callback?next=/verified`,
      captchaToken: captchaToken || undefined,
    },
  });
  if (resent.error) {
    const text = `${resent.error.message} ${resent.error.code ?? ""}`.toLowerCase();
    if (text.includes("captcha")) return NextResponse.json({ error: "The bot check failed. Try again." }, { status: 400 });
    if (text.includes("rate") || resent.error.status === 429) {
      return NextResponse.json({ error: "Too many verification emails. Wait a few minutes and try again." }, { status: 429 });
    }
  }
  return NextResponse.json({ ok: true, message: GENERIC });
}
