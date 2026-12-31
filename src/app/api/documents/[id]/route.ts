import "server-only";
import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/owner";
import { createServiceSupabase } from "@/lib/supabase/server";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const owner = await requireOwner();
  if (!owner.ok) return NextResponse.json({ error: owner.error }, { status: owner.status });
  const { id } = await context.params;
  const row = await owner.supabase.from("documents").select("file_path, name, mime").eq("id", id).eq("user_id", owner.user.id).maybeSingle();
  if (!row.data?.file_path || !String(row.data.file_path).startsWith(`${owner.user.id}/`)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const service = createServiceSupabase() ?? owner.supabase;
  const file = await service.storage.from("documents").download(row.data.file_path);
  if (file.error || !file.data) return NextResponse.json({ error: "Could not open file." }, { status: 500 });
  const bytes = Buffer.from(await file.data.arrayBuffer());
  return new NextResponse(bytes, {
    headers: {
      "Content-Type": row.data.mime || "application/octet-stream",
      "Content-Disposition": `inline; filename="${String(row.data.name).replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
