import "server-only";
import { NextResponse } from "next/server";
import { encryptSecret } from "@/lib/crypto";
import { requireMember } from "@/lib/owner";
import { createServiceSupabase } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const member = await requireMember();
  if (!member.ok) return NextResponse.json({ error: member.error }, { status: member.status });
  const body = await request.json().catch(() => null);
  const key = typeof body?.key === "string" ? body.key.trim() : "";
  if (key.length < 12) return NextResponse.json({ error: "Paste a Claude API key." }, { status: 400 });
  if (!process.env.TOKEN_ENCRYPTION_KEY) return NextResponse.json({ error: "Server encryption is not configured." }, { status: 503 });
  const service = createServiceSupabase();
  if (!service) return NextResponse.json({ error: "Could not save the key." }, { status: 503 });
  const saved = await service.from("connection_secrets").upsert({
    user_id: member.user.id,
    provider: "coach_anthropic",
    encrypted_payload: encryptSecret(key),
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id,provider" });
  if (saved.error) return NextResponse.json({ error: "Could not save the key." }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  const member = await requireMember();
  if (!member.ok) return NextResponse.json({ error: member.error }, { status: member.status });
  const service = createServiceSupabase();
  if (!service) return NextResponse.json({ error: "Could not remove the key." }, { status: 503 });
  await service.from("connection_secrets").delete().eq("user_id", member.user.id).eq("provider", "coach_anthropic");
  return NextResponse.json({ ok: true });
}
