import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/owner";

/** One row per phone, so turning notifications on twice never sends them twice. */
function rowId(endpoint: string) {
  return createHash("sha256").update(endpoint).digest("hex").slice(0, 32);
}

function endpointOf(body: unknown): string | null {
  const endpoint = (body as { endpoint?: unknown } | null)?.endpoint;
  if (typeof endpoint !== "string" || endpoint.length > 2000) return null;
  try {
    return new URL(endpoint).protocol === "https:" ? endpoint : null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const owner = await requireOwner();
  if (!owner.ok) return NextResponse.json({ error: owner.error }, { status: owner.status });
  const body = await request.json().catch(() => null);
  const endpoint = endpointOf(body);
  const keys = (body as { keys?: { p256dh?: unknown; auth?: unknown } } | null)?.keys;
  if (!endpoint || typeof keys?.p256dh !== "string" || typeof keys.auth !== "string") return NextResponse.json({ error: "Could not save notification setting." }, { status: 400 });
  const result = await owner.supabase.from("push_subscriptions").upsert({
    id: rowId(endpoint),
    user_id: owner.user.id,
    subscription: { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } },
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id,id" });
  if (result.error) return NextResponse.json({ error: "Could not save notification setting." }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const owner = await requireOwner();
  if (!owner.ok) return NextResponse.json({ error: owner.error }, { status: owner.status });
  const endpoint = endpointOf(await request.json().catch(() => null));
  if (!endpoint) return NextResponse.json({ error: "Could not save notification setting." }, { status: 400 });
  const result = await owner.supabase.from("push_subscriptions").delete().eq("user_id", owner.user.id).eq("id", rowId(endpoint));
  if (result.error) return NextResponse.json({ error: "Could not save notification setting." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
