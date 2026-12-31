import "server-only";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/owner";
import { hashToken, newCode } from "@/lib/tokens";
import { createServiceSupabase } from "@/lib/supabase/server";

async function adminFamily() {
  const admin = await requireAdmin();
  if (!admin.ok) return admin;
  const service = createServiceSupabase();
  if (!service) return { ok: false as const, status: 503, error: "Admin tools are unavailable." };
  const row = await service.from("lifehq_members").select("family_id").eq("user_id", admin.user.id).maybeSingle();
  return { ok: true as const, admin, service, familyId: (row.data?.family_id as string | null) ?? null };
}

async function ensureFamily(service: NonNullable<ReturnType<typeof createServiceSupabase>>, adminId: string, familyId: string | null) {
  if (familyId) return familyId;
  const created = await service.from("lifehq_families").insert({ created_by: adminId }).select("id").maybeSingle();
  if (!created.data?.id) return null;
  await service.from("lifehq_members").update({ family_id: created.data.id }).eq("user_id", adminId);
  return created.data.id as string;
}

export async function GET() {
  const ctx = await adminFamily();
  if (!ctx.ok) return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  if (!ctx.familyId) return NextResponse.json({ family: null, members: [], invites: [] });
  const members = await ctx.service.from("lifehq_members").select("user_id, email, role, status, created_at").eq("family_id", ctx.familyId).order("created_at");
  const invites = await ctx.service.from("lifehq_invites").select("id, label, expires_at, revoked_at, used_at, created_at").eq("family_id", ctx.familyId).order("created_at", { ascending: false });
  if (members.error || invites.error) return NextResponse.json({ error: "Could not load family accounts." }, { status: 500 });
  return NextResponse.json({ family: { id: ctx.familyId }, members: members.data ?? [], invites: invites.data ?? [] });
}

export async function POST(request: Request) {
  const ctx = await adminFamily();
  if (!ctx.ok) return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  const body = await request.json().catch(() => null);
  const action = String(body?.action ?? "");
  const { admin, service } = ctx;

  if (action === "create") {
    const familyId = await ensureFamily(service, admin.user.id, ctx.familyId);
    if (!familyId) return NextResponse.json({ error: "Could not create a family group." }, { status: 500 });
    return NextResponse.json({ ok: true, family: { id: familyId } });
  }

  if (action === "invite") {
    const familyId = await ensureFamily(service, admin.user.id, ctx.familyId);
    if (!familyId) return NextResponse.json({ error: "Could not create a family group." }, { status: 500 });
    const code = newCode("invite");
    const row = {
      id: crypto.randomUUID(),
      code_hash: hashToken(code),
      label: String(body?.label ?? "").slice(0, 80),
      created_by: admin.user.id,
      family_id: familyId,
      expires_at: new Date(Date.now() + 14 * 86400000).toISOString(),
      created_at: new Date().toISOString(),
    };
    const saved = await service.from("lifehq_invites").insert(row);
    if (saved.error) return NextResponse.json({ error: "Could not create an invite." }, { status: 500 });
    return NextResponse.json({ ok: true, code, id: row.id, expires_at: row.expires_at });
  }

  if (action === "revoke") {
    if (!ctx.familyId) return NextResponse.json({ error: "Create a family group first." }, { status: 400 });
    const id = String(body?.id ?? "");
    const saved = await service.from("lifehq_invites").update({ revoked_at: new Date().toISOString() }).eq("id", id).eq("family_id", ctx.familyId);
    if (saved.error) return NextResponse.json({ error: "Could not revoke that invite." }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  const userId = String(body?.user_id ?? "");
  if (!ctx.familyId) return NextResponse.json({ error: "Create a family group first." }, { status: 400 });
  const target = userId
    ? await service.from("lifehq_members").select("user_id, status, role, family_id").eq("user_id", userId).maybeSingle()
    : { data: null };
  if (action === "remove" || action === "transfer" || action === "reset") {
    if (!target.data || target.data.family_id !== ctx.familyId) {
      return NextResponse.json({ error: "That member is not in this family group." }, { status: 404 });
    }
  }

  if (action === "remove") {
    if (!userId || userId === admin.user.id) return NextResponse.json({ error: "The admin account cannot remove itself." }, { status: 400 });
    const saved = await service.from("lifehq_members").update({ status: "removed" }).eq("user_id", userId).eq("family_id", ctx.familyId);
    if (saved.error) return NextResponse.json({ error: "Could not remove that member." }, { status: 500 });
    await service.from("import_tokens").update({ revoked_at: new Date().toISOString() }).eq("user_id", userId).is("revoked_at", null);
    return NextResponse.json({ ok: true });
  }

  if (action === "transfer") {
    if (!userId || userId === admin.user.id) return NextResponse.json({ error: "Choose another active family member." }, { status: 400 });
    if (!target.data || target.data.status !== "active") return NextResponse.json({ error: "That member is not active." }, { status: 404 });
    const promoted = await service.from("lifehq_members").update({ role: "admin" }).eq("user_id", userId).eq("family_id", ctx.familyId);
    if (promoted.error) return NextResponse.json({ error: "Could not transfer admin." }, { status: 500 });
    const demoted = await service.from("lifehq_members").update({ role: "member" }).eq("user_id", admin.user.id);
    if (demoted.error) return NextResponse.json({ error: "Could not transfer admin." }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "reset") {
    if (!target.data || target.data.status !== "active") return NextResponse.json({ error: "That member is not active." }, { status: 404 });
    const code = newCode("reset");
    const saved = await service.from("lifehq_reset_codes").insert({
      id: crypto.randomUUID(),
      user_id: userId,
      code_hash: hashToken(code),
      expires_at: new Date(Date.now() + 2 * 86400000).toISOString(),
    });
    if (saved.error) return NextResponse.json({ error: "Could not create a reset code." }, { status: 500 });
    return NextResponse.json({ ok: true, code });
  }

  return NextResponse.json({ error: "Unknown family action." }, { status: 400 });
}
