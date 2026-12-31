import { NextResponse } from "next/server";
import { feedRange } from "@/lib/calendar-feed";
import { supabasePublicConfigured } from "@/lib/config";
import { isValidTimeZone, todayISO, TZ } from "@/lib/dates";
import { readCalendar } from "@/lib/ics";
import { requireOwner } from "@/lib/owner";
import { fetchPublicText } from "@/lib/safe-fetch";

export async function POST(request: Request) {
  if (supabasePublicConfigured()) {
    const owner = await requireOwner();
    if (!owner.ok) return NextResponse.json({ error: owner.error }, { status: owner.status });
  }
  const body = await request.json().catch(() => null);
  const url = body && typeof body.url === "string" ? body.url : "";
  const zone = typeof body?.zone === "string" && isValidTimeZone(body.zone) ? body.zone : TZ;
  try {
    const text = await fetchPublicText(url, 6_000_000);
    return NextResponse.json(readCalendar(text, { zone, ...feedRange(todayISO(new Date(), zone)) }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not read that calendar.";
    const status = /too large|https|cannot|not valid|redirected|does not look/.test(message) ? 400 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
