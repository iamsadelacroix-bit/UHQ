import "server-only";
import { decryptSecret, encryptSecret } from "./crypto";
import { createServiceSupabase } from "./supabase/server";

export async function googleAccessToken(userId: string): Promise<string | null> {
  const service = createServiceSupabase();
  if (!service || !process.env.TOKEN_ENCRYPTION_KEY || !process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) return null;
  const row = await service.from("connection_secrets").select("encrypted_payload").eq("user_id", userId).eq("provider", "google").maybeSingle();
  if (!row.data?.encrypted_payload) return null;
  const payload = JSON.parse(decryptSecret(row.data.encrypted_payload)) as { refresh_token?: string; access_token?: string; expiry?: number };
  if (payload.access_token && payload.expiry && payload.expiry > Date.now() + 30_000) return payload.access_token;
  if (!payload.refresh_token) return payload.access_token ?? null;
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      refresh_token: payload.refresh_token,
      grant_type: "refresh_token",
    }),
  });
  const tokens = await response.json();
  if (!tokens.access_token) return null;
  await service.from("connection_secrets").upsert({
    user_id: userId,
    provider: "google",
    encrypted_payload: encryptSecret(JSON.stringify({
      refresh_token: payload.refresh_token,
      access_token: tokens.access_token,
      expiry: Date.now() + Number(tokens.expires_in ?? 0) * 1000,
    })),
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id,provider" });
  return tokens.access_token as string;
}
