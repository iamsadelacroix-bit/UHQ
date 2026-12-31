import "server-only";
import { NextResponse } from "next/server";
import { requireMember } from "@/lib/owner";
import { clearLifeData, loadLifeData } from "@/lib/persist";
import { createServiceSupabase } from "@/lib/supabase/server";

export async function GET() {
  const member = await requireMember();
  if (!member.ok) return NextResponse.json({ error: member.error }, { status: member.status });
  try {
    const data = await loadLifeData(member.supabase, member.user.id);
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "Could not export this account." }, { status: 503 });
  }
}

export async function DELETE() {
  const member = await requireMember();
  if (!member.ok) return NextResponse.json({ error: member.error }, { status: member.status });
  const service = createServiceSupabase();
  if (!service) return NextResponse.json({ error: "Account delete is unavailable." }, { status: 503 });
  if (member.admin && member.familyId) {
    const others = await service.from("lifehq_members").select("user_id").eq("status", "active").eq("family_id", member.familyId).neq("user_id", member.user.id);
    if ((others.data ?? []).length) {
      return NextResponse.json({ error: "Transfer admin to another family member before deleting this account." }, { status: 409 });
    }
  }
  try {
    await clearLifeData(service, member.user.id);
    await service.from("coach_reports").delete().eq("user_id", member.user.id);
    const listed = await service.storage.from("documents").list(member.user.id);
    const paths = (listed.data ?? []).map((item) => `${member.user.id}/${item.name}`);
    if (paths.length) await service.storage.from("documents").remove(paths);
    await service.from("import_tokens").delete().eq("user_id", member.user.id);
    await service.from("coach_usage").delete().eq("user_id", member.user.id);
    await service.from("connection_secrets").delete().eq("user_id", member.user.id);
    await service.from("lifehq_reset_codes").delete().eq("user_id", member.user.id);
    await service.from("lifehq_members").delete().eq("user_id", member.user.id);
    const removed = await service.auth.admin.deleteUser(member.user.id);
    if (removed.error) return NextResponse.json({ error: "Could not delete the sign-in." }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not delete this account." }, { status: 500 });
  }
}
