import "server-only";
import { NextResponse } from "next/server";
import { askCoach } from "@/lib/coach-server";
import { requireMember } from "@/lib/owner";

export async function POST(request: Request) {
  const member = await requireMember();
  if (!member.ok) return NextResponse.json({ error: member.error }, { status: member.status });
  const body = await request.json().catch(() => null);
  const message = typeof body?.message === "string" ? body.message.trim().slice(0, 2000) : "";
  if (!message) return NextResponse.json({ error: "Write a message first." }, { status: 400 });
  const result = await askCoach(member.supabase, member.user, message);
  return NextResponse.json(result.body, { status: result.status });
}
