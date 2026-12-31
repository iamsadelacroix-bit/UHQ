import { NextResponse } from "next/server";
import { googleSignInEnabled, productionReady, supabasePublicConfigured } from "@/lib/config";

const noStore = { headers: { "Cache-Control": "no-store" } };

export async function GET() {
  if (!supabasePublicConfigured()) {
    return NextResponse.json({ mode: "demo" }, noStore);
  }
  const ready = productionReady();
  if (!ready.ok) return NextResponse.json({ mode: "blocked", reason: ready.reason }, noStore);
  return NextResponse.json({ mode: "production", googleSignIn: googleSignInEnabled() }, noStore);
}
