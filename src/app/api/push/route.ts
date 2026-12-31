import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/owner";

export async function POST(request: Request) {
  const owner = await requireOwner();
  if (!owner.ok) return NextResponse.json({ error: owner.error }, { status: owner.status });
  const subscription = await request.json();
  const result = await owner.supabase.from("push_subscriptions").upsert({
    id: crypto.randomUUID(),
    user_id: owner.user.id,
    subscription,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id,id" });
  if (result.error) return NextResponse.json({ error: "Could not save notification setting." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
