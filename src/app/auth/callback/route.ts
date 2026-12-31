import { NextResponse } from "next/server";
import { requestOrigin } from "@/lib/config";
import { ensureMember } from "@/lib/members";
import { createServerSupabase } from "@/lib/supabase/server";

function safeNext(value: string | null) {
  if (value === "/update-password") return "/update-password";
  if (value === "/verified") return "/verified";
  return "/today";
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = requestOrigin(request);
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"));
  const fail = next === "/update-password"
    ? "/update-password?error=link"
    : next === "/verified"
      ? "/verified?error=link"
      : "/sign-in?error=signin";
  const supabase = await createServerSupabase();
  if (!supabase || !code) {
    return NextResponse.redirect(new URL(fail, origin));
  }
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL(fail, origin));
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL(fail, origin));
  }
  if (next !== "/update-password") {
    const member = await ensureMember(data.user);
    if (!member.ok) {
      await supabase.auth.signOut();
      const reason = member.error.toLowerCase().includes("verify") || member.error.toLowerCase().includes("confirm") ? "confirm" : "private";
      return NextResponse.redirect(new URL(`/sign-in?error=${reason}`, origin));
    }
  }
  return NextResponse.redirect(new URL(next, origin));
}
