import { NextResponse } from "next/server";
import { supabasePublicConfigured } from "@/lib/config";
import { parseIcs } from "@/lib/ics";
import { requireOwner } from "@/lib/owner";
import { fetchPublicText } from "@/lib/safe-fetch";

export async function POST(request: Request) {
  if (supabasePublicConfigured()) {
    const owner = await requireOwner();
    if (!owner.ok) return NextResponse.json({ error: owner.error }, { status: owner.status });
  }
  const body = await request.json().catch(() => null);
  const url = body && typeof body.url === "string" ? body.url : "";
  try {
    const text = await fetchPublicText(url);
    return NextResponse.json({ events: parseIcs(text) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not read that calendar.";
    const status = message.includes("too large") || message.includes("https") || message.includes("cannot") || message.includes("not valid") || message.includes("redirected") ? 400 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
