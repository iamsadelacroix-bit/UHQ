import "server-only";
import { NextResponse } from "next/server";
import { requireMember } from "@/lib/owner";
import { loadItems, plaidAllowed, removeItems } from "@/lib/plaid";
import { fail, plaidMember } from "@/lib/plaid-route";
import { createServiceSupabase } from "@/lib/supabase/server";

export async function GET() {
  const member = await requireMember();
  if (!member.ok) return fail(member.error, member.status);
  const service = createServiceSupabase();
  if (!service || !plaidAllowed(member.admin)) return NextResponse.json({ available: false, banks: [] });
  try {
    const items = await loadItems(service, member.user.id);
    return NextResponse.json({ available: true, banks: items.map((item) => item.institution) });
  } catch {
    return fail("Could not check your bank connections.", 503);
  }
}

/** Disconnects every bank and removes its balances. Transaction history stays. */
export async function DELETE() {
  const member = await plaidMember();
  if (!member.ok) return member.response;
  try {
    await removeItems(member.service, member.userId);
    const gone = await member.service.from("accounts").delete().eq("user_id", member.userId).not("plaid_account_id", "is", null);
    if (gone.error) throw gone.error;
    return NextResponse.json({ ok: true });
  } catch {
    return fail("Could not disconnect. Try again.", 502);
  }
}
