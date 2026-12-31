import "server-only";
import { bearerMatches } from "@/lib/config";
import { createServiceSupabase } from "@/lib/supabase/server";

export async function GET(request: Request) {
  if (!bearerMatches(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return new Response("Unauthorized", { status: 401 });
  }
  const supabase = createServiceSupabase();
  if (!supabase) return new Response("Not configured", { status: 503 });
  const ping = await supabase.from("lifehq_members").select("user_id").limit(1);
  if (ping.error) return new Response("Could not reach the database", { status: 500 });
  return Response.json({ ok: true });
}
