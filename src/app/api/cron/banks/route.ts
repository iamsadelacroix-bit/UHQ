import "server-only";
import { bearerMatches } from "@/lib/config";
import { todayISO } from "@/lib/dates";
import { syncBanks } from "@/lib/plaid";
import { createServiceSupabase } from "@/lib/supabase/server";

export const maxDuration = 60;

export async function GET(request: Request) {
  if (!bearerMatches(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!process.env.PLAID_CLIENT_ID || !process.env.PLAID_SECRET) return Response.json({ ok: true, updated: 0 });
  const service = createServiceSupabase();
  if (!service) return new Response("Not configured", { status: 503 });
  const people = await service.from("connection_secrets").select("user_id").eq("provider", "plaid");
  if (people.error) return new Response("Could not load bank connections", { status: 500 });
  let updated = 0;
  for (const person of people.data ?? []) {
    try {
      const result = await syncBanks(service, String(person.user_id), todayISO());
      if (!result.failed.length && !result.signIn.length) updated += 1;
    } catch {
      // One person's bank trouble should not stop the rest.
    }
  }
  return Response.json({ ok: true, updated });
}
