import "server-only";
import { NextResponse } from "next/server";
import type { DataPatch } from "@/lib/diff";
import { requireOwner } from "@/lib/owner";
import { applyPatch, clearLifeData, loadLifeData } from "@/lib/persist";

export async function GET() {
  const owner = await requireOwner();
  if (!owner.ok) return NextResponse.json({ error: owner.error }, { status: owner.status });
  try {
    const data = await loadLifeData(owner.supabase, owner.user.id);
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Life HQ is paused or unavailable." }, { status: 503 });
  }
}

export async function PATCH(request: Request) {
  const owner = await requireOwner();
  if (!owner.ok) return NextResponse.json({ error: owner.error }, { status: owner.status });
  let patch: DataPatch;
  try {
    patch = (await request.json()) as DataPatch;
  } catch {
    return NextResponse.json({ error: "Send only the records that changed." }, { status: 400 });
  }
  if (!patch || typeof patch !== "object" || !patch.upserts || !patch.deletes) {
    return NextResponse.json({ error: "Send only the records that changed." }, { status: 400 });
  }
  try {
    await applyPatch(owner.supabase, owner.user.id, patch);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not save." }, { status: 500 });
  }
}

export async function PUT() {
  return NextResponse.json({ error: "Full-snapshot saves are disabled. Send a change patch." }, { status: 405 });
}

export async function DELETE() {
  const owner = await requireOwner();
  if (!owner.ok) return NextResponse.json({ error: owner.error }, { status: owner.status });
  try {
    await clearLifeData(owner.supabase, owner.user.id);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not delete." }, { status: 500 });
  }
}
