import { NextResponse, type NextRequest } from "next/server";
import { apiRateLimit } from "@/lib/rate-limit";

function configured() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(url && key);
}

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (path.startsWith("/api/")) {
    const limited = apiRateLimit(request);
    if (!limited.ok) return NextResponse.json({ error: limited.error }, { status: limited.status });
  }
  if (!configured()) return NextResponse.next();
  const open =
    path.startsWith("/sign-in") ||
    path.startsWith("/join") ||
    path.startsWith("/sign-up") ||
    path.startsWith("/verified") ||
    path.startsWith("/reset") ||
    path.startsWith("/forgot") ||
    path.startsWith("/update-password") ||
    path.startsWith("/privacy") ||
    path.startsWith("/terms") ||
    path.startsWith("/support") ||
    path.startsWith("/auth/") ||
    path.startsWith("/api/mode") ||
    path.startsWith("/api/auth/") ||
    path.startsWith("/api/import") ||
    path.startsWith("/api/cron") ||
    path.startsWith("/icons") ||
    path.startsWith("/fonts/") ||
    path.startsWith("/vision/") ||
    path === "/sw.js" ||
    path === "/manifest.webmanifest";
  if (open) return NextResponse.next();
  const hasSession = request.cookies.getAll().some((cookie) => cookie.name.includes("auth-token") || cookie.name.startsWith("sb-"));
  if (!hasSession && !path.startsWith("/api/")) {
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
