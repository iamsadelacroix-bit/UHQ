import "server-only";
import { NextResponse } from "next/server";
import { loadItems, PlaidError, plaidRequest } from "@/lib/plaid";
import { fail, plaidMember } from "@/lib/plaid-route";

/** With a bank id this reopens that bank to sign in again; without one it starts a new connection. */
export async function POST(request: Request) {
  const member = await plaidMember();
  if (!member.ok) return member.response;
  const body = await request.json().catch(() => null);
  const bankId = typeof body?.bank === "string" ? body.bank : "";
  try {
    const bank = bankId ? (await loadItems(member.service, member.userId)).find((item) => item.item_id === bankId) : null;
    if (bankId && !bank) return fail("That bank is no longer connected.", 404);
    const redirect = process.env.PLAID_REDIRECT_URI;
    const result = await plaidRequest<{ link_token: string }>("/link/token/create", {
      client_name: "Life HQ",
      language: "en",
      country_codes: ["US"],
      user: { client_user_id: member.userId },
      ...(bank ? { access_token: bank.access_token } : { products: ["transactions"], transactions: { days_requested: 90 } }),
      ...(redirect ? { redirect_uri: redirect } : {}),
    });
    return NextResponse.json({ link_token: result.link_token });
  } catch (error) {
    return fail(error instanceof PlaidError ? error.message : "Could not start the bank connection.", 502);
  }
}
