import { NextResponse } from "next/server";
import { captchaRejected, captchaTokenFrom } from "@/lib/captcha";
import { productionReady, supabasePublicConfigured } from "@/lib/config";
import { ensureMember } from "@/lib/members";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { createServerSupabase } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!supabasePublicConfigured() || !productionReady().ok) {
    return NextResponse.json({ error: "Life HQ is closed until the owner is configured." }, { status: 503 });
  }
  if (!rateLimit(`password:${clientIp(request)}`, 60, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many sign-in attempts. Wait a few minutes and try again." }, { status: 429 });
  }
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const captchaToken = captchaTokenFrom(body);
  if (!email || !password) return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
  if (captchaRejected(captchaToken)) {
    return NextResponse.json({ error: "The bot check failed. Try again." }, { status: 400 });
  }
  const supabase = await createServerSupabase();
  if (!supabase) return NextResponse.json({ error: "Sign-in is unavailable." }, { status: 503 });
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
    options: { captchaToken: captchaToken || undefined },
  });
  if (error || !data.user) {
    const unconfirmed = `${error?.message ?? ""} ${error?.code ?? ""}`.toLowerCase().includes("confirm");
    return NextResponse.json({
      error: unconfirmed ? "Please verify your email first." : "Sign-in didn't finish. Try again.",
      code: unconfirmed ? "unconfirmed" : "signin",
    }, { status: unconfirmed ? 403 : 401 });
  }
  const member = await ensureMember(data.user);
  if (!member.ok) {
    await supabase.auth.signOut();
    return NextResponse.json({ error: member.error }, { status: member.status });
  }
  return NextResponse.json({ ok: true });
}
