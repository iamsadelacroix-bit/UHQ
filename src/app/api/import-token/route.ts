import "server-only";
import { NextResponse } from "next/server";
import { requireMember } from "@/lib/owner";
import { hashToken, newCode } from "@/lib/tokens";

export async function GET() {
  const member = await requireMember();
  if (!member.ok) return NextResponse.json({ error: member.error }, { status: member.status });
  const rows = await member.supabase.from("import_tokens").select("id, token_prefix, created_at, revoked_at").eq("user_id", member.user.id).order("created_at", { ascending: false });
  if (rows.error) return NextResponse.json({ error: "Could not load import tokens." }, { status: 500 });
  return NextResponse.json({ tokens: rows.data ?? [] });
}

export async function POST() {
  const member = await requireMember();
  if (!member.ok) return NextResponse.json({ error: member.error }, { status: member.status });
  const token = newCode("life");
  const saved = await member.supabase.from("import_tokens").insert({
    id: crypto.randomUUID(),
    user_id: member.user.id,
    token_hash: hashToken(token),
    token_prefix: token.slice(0, 10),
    created_at: new Date().toISOString(),
  });
  if (saved.error) return NextResponse.json({ error: "Could not create an import token." }, { status: 500 });
  return NextResponse.json({ ok: true, token });
}

export async function DELETE(request: Request) {
  const member = await requireMember();
  if (!member.ok) return NextResponse.json({ error: member.error }, { status: member.status });
  const body = await request.json().catch(() => null);
  const id = String(body?.id ?? "");
  const saved = await member.supabase.from("import_tokens").update({ revoked_at: new Date().toISOString() }).eq("id", id).eq("user_id", member.user.id);
  if (saved.error) return NextResponse.json({ error: "Could not revoke that token." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
