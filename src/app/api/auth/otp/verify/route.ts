import { NextResponse } from "next/server";
import { productionReady, supabasePublicConfigured } from "@/lib/config";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { ensureMember } from "@/lib/members";
import { createServerSupabase } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!supabasePublicConfigured() || !productionReady().ok) {
    return NextResponse.json({ error: "Life HQ is closed until the owner is configured." }, { status: 503 });
  }
  if (!rateLimit(`otp-verify:${clientIp(request)}`, 20, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many code attempts. Wait a few minutes and try again." }, { status: 429 });
  }
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const token = typeof body?.token === "string" ? body.token.trim() : "";
  if (!email || !/^\d{6}$/.test(token)) return NextResponse.json({ error: "Enter the 6-digit code." }, { status: 400 });
  const supabase = await createServerSupabase();
  if (!supabase) return NextResponse.json({ error: "Sign-in is unavailable." }, { status: 503 });
  const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error || !data.user) return NextResponse.json({ error: "Sign-in didn't finish. Try again." }, { status: 401 });
  const member = await ensureMember(data.user);
  if (!member.ok) {
    await supabase.auth.signOut();
    return NextResponse.json({ error: member.error }, { status: member.status });
  }
  return NextResponse.json({ ok: true });
}
