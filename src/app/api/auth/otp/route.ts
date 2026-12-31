import { NextResponse } from "next/server";
import { productionReady, supabasePublicConfigured } from "@/lib/config";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { createServerSupabase } from "@/lib/supabase/server";
import { createServiceSupabase } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!supabasePublicConfigured() || !productionReady().ok) {
    return NextResponse.json({ error: "Life HQ is closed until the owner is configured." }, { status: 503 });
  }
  if (!rateLimit(`otp:${clientIp(request)}`, 12, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many code requests. Wait a few minutes and try again." }, { status: 429 });
  }
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (email) {
    const service = createServiceSupabase();
    const member = service
      ? await service.from("lifehq_members").select("status").eq("email", email).eq("status", "active").maybeSingle()
      : { data: null };
    if (member.data) {
      const supabase = await createServerSupabase();
      await supabase?.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
    }
  }
  return NextResponse.json({ ok: true, message: "If this email has an account, a sign-in code was sent. On the free Supabase email service, codes only reach project team addresses." });
}
