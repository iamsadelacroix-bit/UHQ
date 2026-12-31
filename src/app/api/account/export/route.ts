import "server-only";
import { NextResponse } from "next/server";
import { buildBackup, moneyCsv, trackersCsv } from "@/lib/backup";
import { requireMember } from "@/lib/owner";
import { loadLifeData } from "@/lib/persist";

export async function GET(request: Request) {
  const member = await requireMember();
  if (!member.ok) return NextResponse.json({ error: member.error }, { status: member.status });
  const kind = new URL(request.url).searchParams.get("kind") ?? "json";
  try {
    const data = await loadLifeData(member.supabase, member.user.id);
    if (kind === "money") {
      return new NextResponse(moneyCsv(data), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": "attachment; filename=\"life-hq-money.csv\"",
          "Cache-Control": "no-store",
        },
      });
    }
    if (kind === "trackers") {
      return new NextResponse(trackersCsv(data), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": "attachment; filename=\"life-hq-trackers.csv\"",
          "Cache-Control": "no-store",
        },
      });
    }
    if (kind !== "json") return NextResponse.json({ error: "Choose json, money, or trackers." }, { status: 400 });
    return NextResponse.json(buildBackup(data), {
      headers: {
        "Content-Disposition": "attachment; filename=\"life-hq-export.json\"",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Could not export this account." }, { status: 503 });
  }
}
