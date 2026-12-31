import "server-only";
import { NextResponse } from "next/server";
import { requireMember } from "./owner";
import { plaidAllowed } from "./plaid";
import { createServiceSupabase } from "./supabase/server";

export const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function plaidMember() {
  const member = await requireMember();
  if (!member.ok) return { ok: false as const, response: fail(member.error, member.status) };
  if (!plaidAllowed(member.admin)) return { ok: false as const, response: fail("Bank connections are not available yet.", 403) };
  const service = createServiceSupabase();
  if (!service) return { ok: false as const, response: fail("Database is not configured.", 503) };
  return { ok: true as const, userId: member.user.id, service };
}
