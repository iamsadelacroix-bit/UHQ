import { NextResponse } from "next/server";
import { captchaRejected, captchaTokenFrom } from "@/lib/captcha";
import { productionReady, requestOrigin, supabasePublicConfigured } from "@/lib/config";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { createServerSupabase, createServiceSupabase } from "@/lib/supabase/server";

const GENERIC = "If this email has an account, a reset link was sent. Open that link in this same browser.";

export async function POST(request: Request) {
  if (!supabasePublicConfigured() || !productionReady().ok) {
    return NextResponse.json({ error: "Life HQ is closed until the admin is configured." }, { status: 503 });
  }
  if (!rateLimit(`forgot:${clientIp(request)}`, 8, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many reset emails. Wait a few minutes and try again." }, { status: 429 });
  }
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const captchaToken = captchaTokenFrom(body);
  if (!email.includes("@")) return NextResponse.json({ error: "Enter the email for this account." }, { status: 400 });
  if (captchaRejected(captchaToken)) {
    return NextResponse.json({ error: "Complete the bot check and try again." }, { status: 400 });
  }

  const service = createServiceSupabase();
  const member = service
    ? await service.from("lifehq_members").select("status").eq("email", email).eq("status", "active").maybeSingle()
    : { data: null };
  if (member.data) {
    const supabase = await createServerSupabase();
    await supabase?.auth.resetPasswordForEmail(email, {
      redirectTo: `${requestOrigin(request)}/auth/callback?next=/update-password`,
      captchaToken: captchaToken || undefined,
    });
  }
  return NextResponse.json({ ok: true, message: GENERIC });
}
