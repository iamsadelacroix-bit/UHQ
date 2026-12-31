import "server-only";
import { NextResponse } from "next/server";
import { productionReady, supabasePublicConfigured } from "@/lib/config";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { hashToken } from "@/lib/tokens";
import { createServiceSupabase } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!supabasePublicConfigured() || !productionReady().ok) {
    return NextResponse.json({ error: "Life HQ is closed until the admin is configured." }, { status: 503 });
  }
  if (!rateLimit(`reset:${clientIp(request)}`, 12, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many reset attempts. Wait a few minutes and try again." }, { status: 429 });
  }
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const code = typeof body?.code === "string" ? body.code.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!email || !code || password.length < 8) {
    return NextResponse.json({ error: "Email, reset code, and a new password of at least 8 characters are required." }, { status: 400 });
  }
  const service = createServiceSupabase();
  if (!service) return NextResponse.json({ error: "Password reset is unavailable." }, { status: 503 });
  const member = await service.from("lifehq_members").select("user_id, status").eq("email", email).maybeSingle();
  if (!member.data || member.data.status !== "active") {
    return NextResponse.json({ error: "That reset code is not valid." }, { status: 403 });
  }
  const reset = await service.from("lifehq_reset_codes").select("*").eq("user_id", member.data.user_id).eq("code_hash", hashToken(code)).is("used_at", null).maybeSingle();
  if (!reset.data || new Date(reset.data.expires_at).getTime() < Date.now()) {
    return NextResponse.json({ error: "That reset code is not valid." }, { status: 403 });
  }
  const updated = await service.auth.admin.updateUserById(member.data.user_id, { password });
  if (updated.error) return NextResponse.json({ error: "Could not update the password." }, { status: 500 });
  await service.from("lifehq_reset_codes").update({ used_at: new Date().toISOString() }).eq("id", reset.data.id);
  await service.from("lifehq_members").update({ password_reset_at: new Date().toISOString(), password_reset_seen_at: null }).eq("user_id", member.data.user_id);
  return NextResponse.json({ ok: true });
}
