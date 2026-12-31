import "server-only";
import { NextResponse } from "next/server";
import { PlaidError, plaidRequest } from "@/lib/plaid";
import { fail, plaidMember } from "@/lib/plaid-route";

export async function POST() {
  const member = await plaidMember();
  if (!member.ok) return member.response;
  try {
    const redirect = process.env.PLAID_REDIRECT_URI;
    const result = await plaidRequest<{ link_token: string }>("/link/token/create", {
      client_name: "Life HQ",
      language: "en",
      country_codes: ["US"],
      user: { client_user_id: member.userId },
      products: ["transactions"],
      transactions: { days_requested: 90 },
      ...(redirect ? { redirect_uri: redirect } : {}),
    });
    return NextResponse.json({ link_token: result.link_token });
  } catch (error) {
    return fail(error instanceof PlaidError ? error.message : "Could not start the bank connection.", 502);
  }
}
