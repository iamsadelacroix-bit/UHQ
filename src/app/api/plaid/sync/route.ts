import "server-only";
import { NextResponse } from "next/server";
import { resolveTimeZone, todayISO } from "@/lib/dates";
import { syncBanks } from "@/lib/plaid";
import { fail, plaidMember } from "@/lib/plaid-route";
import { rateLimit } from "@/lib/rate-limit";

export const maxDuration = 60;

export async function POST(request: Request) {
  const member = await plaidMember();
  if (!member.ok) return member.response;
  if (!rateLimit(`plaid-sync:${member.userId}`, 10, 10 * 60 * 1000)) return fail("You just synced. Try again in a few minutes.", 429);
  const body = await request.json().catch(() => null);
  const today = todayISO(new Date(), resolveTimeZone(typeof body?.timezone === "string" ? body.timezone : undefined));
  try {
    const { failed, signIn } = await syncBanks(member.service, member.userId, today);
    return NextResponse.json({ ok: !failed.length && !signIn.length, failed, sign_in: signIn });
  } catch {
    return fail("Could not update your bank data.", 502);
  }
}
