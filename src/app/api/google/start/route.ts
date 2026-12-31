import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { googleConnectAllowed } from "@/lib/config";
import { requireMember } from "@/lib/owner";

export async function GET(request: Request) {
  const owner = await requireMember();
  if (!owner.ok) return NextResponse.redirect(new URL("/sign-in", request.url));
  if (!owner.admin || !googleConnectAllowed(owner.user.email)) {
    return NextResponse.redirect(new URL("/settings?google=owner-only", request.url));
  }
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const redirect = process.env.GOOGLE_REDIRECT_URI ?? `${new URL(request.url).origin}/api/google/callback`;
  if (!clientId) return NextResponse.redirect(new URL("/settings", request.url));
  const state = randomBytes(24).toString("hex");
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirect,
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    state,
    scope: "https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/gmail.compose https://www.googleapis.com/auth/calendar.readonly",
  });
  const response = NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  response.cookies.set("lifehq_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: new URL(request.url).protocol === "https:",
    path: "/",
    maxAge: 600,
  });
  return response;
}
