import "server-only";
import { NextResponse } from "next/server";
import { LEGAL_VERSION } from "@/lib/legal";
import { requireMember } from "@/lib/owner";
import { createServiceSupabase } from "@/lib/supabase/server";

export async function GET() {
  const member = await requireMember();
  if (!member.ok) return NextResponse.json({ error: member.error }, { status: member.status });
  const row = await member.supabase.from("lifehq_members").select("terms_version, privacy_version, consented_at, analytics_consent").eq("user_id", member.user.id).maybeSingle();
  const current = row.data?.terms_version === LEGAL_VERSION && row.data?.privacy_version === LEGAL_VERSION;
  return NextResponse.json({
    current,
    version: LEGAL_VERSION,
    consented_at: row.data?.consented_at ?? null,
    analytics_consent: Boolean(row.data?.analytics_consent),
  });
}

export async function POST(request: Request) {
  const member = await requireMember();
  if (!member.ok) return NextResponse.json({ error: member.error }, { status: member.status });
  const body = await request.json().catch(() => null);
  if (body?.terms !== true || body?.privacy !== true) {
    return NextResponse.json({ error: "Agree to the Terms of Use and the Privacy Policy to continue." }, { status: 400 });
  }
  const service = createServiceSupabase();
  if (!service) return NextResponse.json({ error: "Consent could not be saved." }, { status: 503 });
  const saved = await service.from("lifehq_members").update({
    terms_version: LEGAL_VERSION,
    privacy_version: LEGAL_VERSION,
    consented_at: new Date().toISOString(),
    analytics_consent: body?.analytics === true,
  }).eq("user_id", member.user.id);
  if (saved.error) return NextResponse.json({ error: "Consent could not be saved." }, { status: 500 });
  return NextResponse.json({ ok: true, version: LEGAL_VERSION });
}

export async function PATCH(request: Request) {
  const member = await requireMember();
  if (!member.ok) return NextResponse.json({ error: member.error }, { status: member.status });
  const body = await request.json().catch(() => null);
  if (typeof body?.analytics !== "boolean") {
    return NextResponse.json({ error: "Choose whether analytics can run." }, { status: 400 });
  }
  const row = await member.supabase.from("lifehq_members").select("terms_version, privacy_version").eq("user_id", member.user.id).maybeSingle();
  if (row.data?.terms_version !== LEGAL_VERSION || row.data?.privacy_version !== LEGAL_VERSION) {
    return NextResponse.json({ error: "Agree to the current Terms of Use and Privacy Policy first." }, { status: 409 });
  }
  const service = createServiceSupabase();
  if (!service) return NextResponse.json({ error: "Consent could not be saved." }, { status: 503 });
  const saved = await service.from("lifehq_members").update({ analytics_consent: body.analytics }).eq("user_id", member.user.id);
  if (saved.error) return NextResponse.json({ error: "Consent could not be saved." }, { status: 500 });
  return NextResponse.json({ ok: true, analytics_consent: body.analytics });
}
