import "server-only";
import { NextResponse } from "next/server";
import { productionReady, supabasePublicConfigured } from "@/lib/config";
import { applyImport } from "@/lib/import-sync";
import { selectAll } from "@/lib/persist";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { hashToken } from "@/lib/tokens";
import { createServiceSupabase } from "@/lib/supabase/server";

async function userForToken(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return null;
  const supabase = createServiceSupabase();
  if (!supabase) return null;
  const row = await supabase.from("import_tokens").select("user_id, revoked_at").eq("token_hash", hashToken(token)).maybeSingle();
  if (!row.data || row.data.revoked_at) return null;
  const member = await supabase.from("lifehq_members").select("status").eq("user_id", row.data.user_id).maybeSingle();
  if (!member.data || member.data.status !== "active") return null;
  return { supabase, userId: row.data.user_id as string };
}

export async function GET(request: Request) {
  if (!supabasePublicConfigured() || !productionReady().ok) {
    return NextResponse.json({ error: "Life HQ is not configured." }, { status: 503 });
  }
  const auth = await userForToken(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const items = await selectAll(auth.supabase, "brain_dump", auth.userId);
  return NextResponse.json({
    brain_dump: items.map((item) => ({ id: item.id, body: item.body, done: item.done, created_at: item.created_at })),
  });
}

export async function POST(request: Request) {
  if (!supabasePublicConfigured() || !productionReady().ok) {
    return NextResponse.json({ error: "Life HQ is not configured." }, { status: 503 });
  }
  if (!rateLimit(`import:${clientIp(request)}`, 40, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many imports. Wait a few minutes and try again." }, { status: 429 });
  }
  const auth = await userForToken(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send valid JSON." }, { status: 400 });
  }
  try {
    const result = await applyImport(auth.supabase, auth.userId, body);
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch {
    return NextResponse.json({ error: "Import failed." }, { status: 500 });
  }
}
