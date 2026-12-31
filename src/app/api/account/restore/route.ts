import "server-only";
import { NextResponse } from "next/server";
import { BACKUP_MAX_BYTES, parseBackup } from "@/lib/backup";
import type { DataPatch } from "@/lib/diff";
import { requireMember } from "@/lib/owner";
import { applyPatch } from "@/lib/persist";
import { ARRAY_TABLES } from "@/lib/tables";

export async function POST(request: Request) {
  const member = await requireMember();
  if (!member.ok) return NextResponse.json({ error: member.error }, { status: member.status });
  const raw = await request.text();
  if (raw.length > BACKUP_MAX_BYTES) return NextResponse.json({ error: "That backup is too large to restore." }, { status: 413 });
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "That file is not valid JSON." }, { status: 400 });
  }
  const backup = parseBackup(parsed);
  if (!backup.ok) return NextResponse.json({ error: backup.error }, { status: 400 });

  const patch: DataPatch = {
    settings: backup.data.settings,
    categories: backup.data.categories,
    alert_rules: backup.data.alert_rules,
    upserts: {},
    deletes: {},
  };
  for (const table of ARRAY_TABLES) {
    const rows = (backup.data as unknown as Record<string, Record<string, unknown>[]>)[table] ?? [];
    if (rows.length) patch.upserts[table] = rows;
  }
  try {
    await applyPatch(member.supabase, member.user.id, patch);
    return NextResponse.json({ ok: true, restored: true });
  } catch {
    return NextResponse.json({ error: "Could not restore that backup." }, { status: 500 });
  }
}
