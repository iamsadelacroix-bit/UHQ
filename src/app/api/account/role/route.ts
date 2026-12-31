import "server-only";
import { NextResponse } from "next/server";
import { requireMember } from "@/lib/owner";

export async function GET() {
  const member = await requireMember();
  if (!member.ok) return NextResponse.json({ error: member.error }, { status: member.status });
  return NextResponse.json({ admin: member.admin });
}
