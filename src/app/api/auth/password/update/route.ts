import { NextResponse } from "next/server";
import { passwordProblem } from "@/lib/password";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { requireMember } from "@/lib/owner";
import { createServiceSupabase } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!rateLimit(`password-update:${clientIp(request)}`, 12, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many password changes. Wait a few minutes and try again." }, { status: 429 });
  }
  const member = await requireMember();
  if (!member.ok) return NextResponse.json({ error: "This reset link is missing or expired. Request a new one." }, { status: 401 });
  const body = await request.json().catch(() => null);
  const password = typeof body?.password === "string" ? body.password : "";
  const confirm = typeof body?.confirm === "string" ? body.confirm : "";
  const problem = passwordProblem(password, confirm);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  const updated = await member.supabase.auth.updateUser({ password });
  if (updated.error) return NextResponse.json({ error: "Could not save the new password. Request a new reset link." }, { status: 400 });
  const service = createServiceSupabase();
  await service?.from("lifehq_members").update({ password_reset_at: new Date().toISOString(), password_reset_seen_at: null }).eq("user_id", member.user.id);
  return NextResponse.json({ ok: true });
}
