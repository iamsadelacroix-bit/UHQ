import "server-only";
import { productionReady, supabasePublicConfigured } from "./config";
import { ensureMember } from "./members";
import { createServerSupabase } from "./supabase/server";

export async function requireMember() {
  if (!supabasePublicConfigured()) {
    return { ok: false as const, status: 400, error: "Demo mode has no server database." };
  }
  const ready = productionReady();
  if (!ready.ok) return { ok: false as const, status: 503, error: ready.reason ?? "Life HQ is not configured." };
  const supabase = await createServerSupabase();
  if (!supabase) return { ok: false as const, status: 503, error: "Database is not configured." };
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return { ok: false as const, status: 401, error: "Sign in required." };
  const ensured = await ensureMember(data.user);
  if (!ensured.ok) return { ok: false as const, status: ensured.status, error: ensured.error };
  return {
    ok: true as const,
    user: data.user,
    supabase,
    role: ensured.member.role,
    admin: ensured.member.role === "admin",
    familyId: ensured.member.family_id,
  };
}

export async function requireOwner() {
  return requireMember();
}

export async function requireAdmin() {
  const member = await requireMember();
  if (!member.ok) return member;
  if (!member.admin) return { ok: false as const, status: 403, error: "Only the admin can do that." };
  return member;
}
