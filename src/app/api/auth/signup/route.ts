import "server-only";
import { NextResponse } from "next/server";
import { signupErrorMessage } from "@/lib/auth-errors";
import { captchaRejected, captchaTokenFrom } from "@/lib/captcha";
import { productionReady, requestOrigin, supabasePublicConfigured } from "@/lib/config";
import { LEGAL_VERSION } from "@/lib/legal";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { hashToken } from "@/lib/tokens";
import { createServerSupabase, createServiceSupabase } from "@/lib/supabase/server";

async function emailTaken(email: string): Promise<boolean> {
  const service = createServiceSupabase();
  if (!service) return false;
  for (let page = 1; page <= 20; page += 1) {
    const listed = await service.auth.admin.listUsers({ page, perPage: 200 });
    if (listed.error) return false;
    const users = listed.data.users ?? [];
    if (users.some((user) => (user.email ?? "").trim().toLowerCase() === email)) return true;
    if (users.length < 200) return false;
  }
  return false;
}

export async function POST(request: Request) {
  if (!supabasePublicConfigured() || !productionReady().ok) {
    return NextResponse.json({ error: "Life HQ is closed until the admin is configured." }, { status: 503 });
  }
  const signupLimit = Number(process.env.LIFEHQ_SIGNUP_LIMIT ?? 12);
  if (!rateLimit(`signup:${clientIp(request)}`, Number.isFinite(signupLimit) && signupLimit > 0 ? signupLimit : 12, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many sign-up attempts. Wait a few minutes and try again." }, { status: 429 });
  }
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const code = typeof body?.code === "string" ? body.code.trim() : "";
  const captchaToken = captchaTokenFrom(body);
  if (!email.includes("@") || password.length < 8) {
    return NextResponse.json({ error: "Email and a password of at least 8 characters are required." }, { status: 400 });
  }
  if (body?.agree !== true) {
    return NextResponse.json({ error: "Agree to the Terms of Use and the Privacy Policy to create an account." }, { status: 400 });
  }
  if (captchaRejected(captchaToken)) {
    return NextResponse.json({ error: "The bot check failed. Try again." }, { status: 400 });
  }
  const service = createServiceSupabase();
  if (!service) return NextResponse.json({ error: "Sign-up is unavailable." }, { status: 503 });

  let pendingInviteId = "";
  if (code) {
    const invite = await service.from("lifehq_invites").select("*").eq("code_hash", hashToken(code)).maybeSingle();
    if (!invite.data || invite.data.revoked_at || invite.data.used_at) {
      return NextResponse.json({ error: "That invite is not valid." }, { status: 403 });
    }
    if (invite.data.expires_at && new Date(invite.data.expires_at).getTime() < Date.now()) {
      return NextResponse.json({ error: "That invite has expired." }, { status: 403 });
    }
    pendingInviteId = String(invite.data.id);
  }

  if (await emailTaken(email)) {
    return NextResponse.json({ error: signupErrorMessage("already registered") }, { status: 409 });
  }

  const supabase = await createServerSupabase();
  if (!supabase) return NextResponse.json({ error: "Sign-up is unavailable." }, { status: 503 });
  const created = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${requestOrigin(request)}/auth/callback?next=/verified`,
      captchaToken: captchaToken || undefined,
      data: {
        terms_version: LEGAL_VERSION,
        privacy_version: LEGAL_VERSION,
        consented_at: new Date().toISOString(),
        pending_invite_id: pendingInviteId || undefined,
      },
    },
  });
  if (created.error) {
    const status = created.error.status === 429 ? 429 : 409;
    return NextResponse.json({ error: signupErrorMessage(created.error.message, created.error.status) }, { status });
  }
  if (created.data.user && (created.data.user.identities?.length ?? 0) === 0) {
    return NextResponse.json({ error: signupErrorMessage("already registered") }, { status: 409 });
  }
  return NextResponse.json({
    ok: true,
    confirm: true,
    message: "Verification email sent!",
  });
}
