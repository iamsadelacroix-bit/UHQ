import { NextResponse } from "next/server";
import { requireMember } from "@/lib/owner";
import { createServiceSupabase } from "@/lib/supabase/server";

export async function GET() {
  const member = await requireMember();
  if (!member.ok) return NextResponse.json({ error: member.error }, { status: member.status });
  const service = createServiceSupabase();
  if (!service) return NextResponse.json({ reset: false });
  const row = await service.from("lifehq_members").select("password_reset_at, password_reset_seen_at").eq("user_id", member.user.id).maybeSingle();
  const resetAt = row.data?.password_reset_at ? new Date(row.data.password_reset_at).getTime() : 0;
  const seenAt = row.data?.password_reset_seen_at ? new Date(row.data.password_reset_seen_at).getTime() : 0;
  return NextResponse.json({ reset: Boolean(resetAt && resetAt > seenAt) });
}

export async function POST() {
  const member = await requireMember();
  if (!member.ok) return NextResponse.json({ error: member.error }, { status: member.status });
  const service = createServiceSupabase();
  if (!service) return NextResponse.json({ error: "Notice is unavailable." }, { status: 503 });
  const saved = await service.from("lifehq_members").update({ password_reset_seen_at: new Date().toISOString() }).eq("user_id", member.user.id);
  if (saved.error) return NextResponse.json({ error: "Could not dismiss the notice." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
