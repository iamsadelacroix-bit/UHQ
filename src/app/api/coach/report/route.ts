import "server-only";
import { NextResponse } from "next/server";
import { requireMember } from "@/lib/owner";
import { createServiceSupabase } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const member = await requireMember();
  if (!member.ok) return NextResponse.json({ error: member.error }, { status: member.status });
  const body = await request.json().catch(() => null);
  const reason = typeof body?.reason === "string" ? body.reason.trim().slice(0, 400) : "";
  const excerpt = typeof body?.reply === "string" ? body.reply.trim().slice(0, 500) : "";
  const messageId = typeof body?.message_id === "string" ? body.message_id.slice(0, 80) : "";
  if (!reason) return NextResponse.json({ error: "Say what was wrong with that reply." }, { status: 400 });
  const service = createServiceSupabase();
  if (!service) return NextResponse.json({ error: "Reports are unavailable." }, { status: 503 });
  const saved = await service.from("coach_reports").insert({
    id: crypto.randomUUID(),
    user_id: member.user.id,
    message_id: messageId || null,
    reason,
    reply_excerpt: excerpt,
  });
  if (saved.error) return NextResponse.json({ error: "Could not save that report." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
