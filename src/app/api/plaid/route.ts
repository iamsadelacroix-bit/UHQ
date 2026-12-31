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
    return NextResponse.json({ available: true, banks: items.map((item) => ({ id: item.item_id, name: item.institution, needs_login: Boolean(item.needs_login), synced_at: item.synced_at ?? null })) });
  } catch {
    return fail("Could not check your bank connections.", 503);
  }
}

/** Disconnects one bank and removes its balances. Transaction history stays. */
export async function DELETE(request: Request) {
  const member = await plaidMember();
  if (!member.ok) return member.response;
  const itemId = new URL(request.url).searchParams.get("bank");
  if (!itemId) return fail("Choose a bank to disconnect.", 400);
  try {
    const closed = await removeItems(member.service, member.userId, itemId);
    if (closed.length) {
      const gone = await member.service.from("accounts").delete().eq("user_id", member.userId).in("plaid_item_id", closed);
      if (gone.error) throw gone.error;
    }
    return NextResponse.json({ ok: true });
  } catch {
    return fail("Could not disconnect. Try again.", 502);
  }
}
