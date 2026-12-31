import "server-only";
import { NextResponse } from "next/server";
import { loadItems, PlaidError, plaidRequest, saveItems } from "@/lib/plaid";
import { fail, plaidMember } from "@/lib/plaid-route";

export async function POST(request: Request) {
  const member = await plaidMember();
  if (!member.ok) return member.response;
  const body = await request.json().catch(() => null);
  const publicToken = typeof body?.public_token === "string" ? body.public_token : "";
  if (!publicToken) return fail("The bank connection was not finished.", 400);
  const institution = typeof body?.institution === "string" ? body.institution.trim().slice(0, 100) : "";
  try {
    const items = await loadItems(member.service, member.userId);
    if (items.length >= 10) return fail("You have reached the limit of 10 banks.", 400);
    if (institution && items.some((item) => item.institution === institution)) return fail(`${institution} is already connected.`, 400);
    const result = await plaidRequest<{ access_token: string; item_id: string }>("/item/public_token/exchange", { public_token: publicToken });
    items.push({ item_id: result.item_id, access_token: result.access_token, institution: institution || "Bank", cursor: null });
    try {
      await saveItems(member.service, member.userId, items);
    } catch (error) {
      // Don't leave a connection open at Plaid that Life HQ has no record of.
      await plaidRequest("/item/remove", { access_token: result.access_token }).catch(() => undefined);
      throw error;
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return fail(error instanceof PlaidError ? error.message : "Could not save the bank connection.", 502);
  }
}
