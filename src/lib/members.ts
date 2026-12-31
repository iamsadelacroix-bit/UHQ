import "server-only";
import { ownerEmail } from "@/lib/config";
import { LEGAL_VERSION } from "@/lib/legal";
import { createServiceSupabase } from "@/lib/supabase/server";
import { sendWelcomeEmail } from "@/lib/welcome-email";
import type { User } from "@supabase/supabase-js";

export type MemberRow = {
  user_id: string;
  email: string;
  role: "admin" | "member";
  status: string;
  family_id: string | null;
};

function confirmed(user: User): boolean {
  return Boolean(user.email_confirmed_at || user.confirmed_at);
}

export async function ensureMember(user: User): Promise<{ ok: true; member: MemberRow } | { ok: false; status: number; error: string }> {
  if (!confirmed(user)) {
    return { ok: false, status: 403, error: "Please verify your email first." };
  }
  const service = createServiceSupabase();
  if (!service) return { ok: false, status: 503, error: "Database is not configured." };
  const existing = await service.from("lifehq_members").select("user_id, email, role, status, family_id, welcomed_at").eq("user_id", user.id).maybeSingle();
  if (existing.data) {
    if (existing.data.status !== "active") return { ok: false, status: 403, error: "This account is not active." };
    await maybeSendWelcome(existing.data.user_id, existing.data.email, existing.data.welcomed_at);
    return { ok: true, member: existing.data as MemberRow };
  }

  const email = (user.email ?? "").trim().toLowerCase();
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const adminEmail = ownerEmail();
  const admins = await service.from("lifehq_members").select("user_id").eq("role", "admin").eq("status", "active").limit(1);
  const role = adminEmail && email === adminEmail && !(admins.data ?? []).length ? "admin" : "member";
  const inserted = await service.from("lifehq_members").insert({
    user_id: user.id,
    email,
    role,
    status: "active",
    family_id: null,
    terms_version: typeof meta.terms_version === "string" ? meta.terms_version : LEGAL_VERSION,
    privacy_version: typeof meta.privacy_version === "string" ? meta.privacy_version : LEGAL_VERSION,
    consented_at: typeof meta.consented_at === "string" ? meta.consented_at : new Date().toISOString(),
    analytics_consent: false,
  }).select("user_id, email, role, status, family_id").maybeSingle();
  if (inserted.error || !inserted.data) {
    const again = await service.from("lifehq_members").select("user_id, email, role, status, family_id").eq("user_id", user.id).maybeSingle();
    if (again.data?.status === "active") return { ok: true, member: again.data as MemberRow };
    return { ok: false, status: 500, error: "Could not finish sign-up." };
  }

  const inviteId = typeof meta.pending_invite_id === "string" ? meta.pending_invite_id : "";
  if (inviteId) await joinFamilyFromInvite(user.id, inviteId);
  const fresh = await service.from("lifehq_members").select("user_id, email, role, status, family_id, welcomed_at").eq("user_id", user.id).maybeSingle();
  const member = (fresh.data ?? inserted.data) as MemberRow & { welcomed_at?: string | null };
  await maybeSendWelcome(member.user_id, member.email, member.welcomed_at ?? null);
  return { ok: true, member };
}

async function maybeSendWelcome(userId: string, email: string, welcomedAt: string | null | undefined) {
  if (welcomedAt || !email) return;
  if (!process.env.RESEND_API_KEY?.trim()) return;
  const service = createServiceSupabase();
  if (!service) return;
  const claimed = await service.from("lifehq_members").update({ welcomed_at: new Date().toISOString() }).eq("user_id", userId).is("welcomed_at", null).select("user_id").maybeSingle();
  if (!claimed.data) return;
  const sent = await sendWelcomeEmail(email);
  if (!sent.ok) {
    await service.from("lifehq_members").update({ welcomed_at: null }).eq("user_id", userId);
  }
}

async function joinFamilyFromInvite(userId: string, inviteId: string) {
  const service = createServiceSupabase();
  if (!service) return;
  const invite = await service.from("lifehq_invites").select("*").eq("id", inviteId).maybeSingle();
  if (!invite.data || invite.data.revoked_at || invite.data.used_at || !invite.data.family_id) return;
  if (invite.data.expires_at && new Date(invite.data.expires_at).getTime() < Date.now()) return;
  await service.from("lifehq_invites").update({ used_by: userId, used_at: new Date().toISOString() }).eq("id", inviteId).is("used_at", null);
  const claimed = await service.from("lifehq_invites").select("used_by").eq("id", inviteId).maybeSingle();
  if (claimed.data?.used_by !== userId) return;
  const member = await service.from("lifehq_members").select("role").eq("user_id", userId).maybeSingle();
  if (!member.data || member.data.role === "admin") return;
  await service.from("lifehq_members").update({ family_id: invite.data.family_id }).eq("user_id", userId);
}
