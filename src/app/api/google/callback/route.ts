import "server-only";
import { NextResponse } from "next/server";
import { encryptSecret } from "@/lib/crypto";
import { googleConnectAllowed } from "@/lib/config";
import { requireMember } from "@/lib/owner";
import { createServiceSupabase } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const owner = await requireMember();
  const url = new URL(request.url);
  if (!owner.ok) return NextResponse.redirect(new URL("/sign-in", url.origin));
  if (!owner.admin || !googleConnectAllowed(owner.user.email)) {
    return NextResponse.redirect(new URL("/settings?google=owner-only", url.origin));
  }
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookie = request.headers.get("cookie") ?? "";
  const expected = cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith("lifehq_oauth_state="))?.slice("lifehq_oauth_state=".length);
  if (!code || !state || !expected || state !== expected || !process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return NextResponse.redirect(new URL("/settings?google=failed", url.origin));
  }
  const redirect = process.env.GOOGLE_REDIRECT_URI ?? `${url.origin}/api/google/callback`;
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirect,
      grant_type: "authorization_code",
    }),
  });
  const tokens = await tokenResponse.json();
  if (!tokens.refresh_token && !tokens.access_token) {
    return NextResponse.redirect(new URL("/settings?google=failed", url.origin));
  }
  const service = createServiceSupabase();
  if (service && process.env.TOKEN_ENCRYPTION_KEY) {
    const encrypted = encryptSecret(JSON.stringify({
      refresh_token: tokens.refresh_token ?? null,
      access_token: tokens.access_token ?? null,
      expiry: Date.now() + Number(tokens.expires_in ?? 0) * 1000,
    }));
    await service.from("connection_secrets").upsert({
      user_id: owner.user.id,
      provider: "google",
      encrypted_payload: encrypted,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id,provider" });
    await service.from("connections").upsert([
      { id: "gmail", user_id: owner.user.id, provider: "gmail", status: "connected", last_sync: new Date().toISOString(), detail: "Connected", updated_at: new Date().toISOString() },
      { id: "google_calendar", user_id: owner.user.id, provider: "google_calendar", status: "connected", last_sync: new Date().toISOString(), detail: "Connected", updated_at: new Date().toISOString() },
    ], { onConflict: "user_id,id" });
  }
  const response = NextResponse.redirect(new URL("/settings", url.origin));
  response.cookies.set("lifehq_oauth_state", "", { httpOnly: true, path: "/", maxAge: 0 });
  return response;
}
