import "server-only";
import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/owner";
import { STORAGE_FILE_LIMIT_BYTES, storageUserLimitBytes } from "@/lib/storage-limits";
import { createServiceSupabase } from "@/lib/supabase/server";

const ALLOWED = new Set(["application/pdf", "image/png", "image/jpeg", "text/plain", "text/csv"]);
const FOLDERS = new Set(["ids", "work", "school", "health", "finance", "other"]);
const EXT: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  txt: "text/plain",
  csv: "text/csv",
};

function resolvedType(file: File): string {
  if (file.type && ALLOWED.has(file.type)) return file.type;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return EXT[ext] ?? "";
}

function safeName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 80) || "file";
}

export async function POST(request: Request) {
  const owner = await requireOwner();
  if (!owner.ok) return NextResponse.json({ error: owner.error }, { status: owner.status });
  const form = await request.formData();
  const file = form.get("file");
  const folder = String(form.get("folder") ?? "other");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a file." }, { status: 400 });
  if (file.size > STORAGE_FILE_LIMIT_BYTES) return NextResponse.json({ error: "Files must be under 10 MB." }, { status: 400 });
  const used = await owner.supabase.from("documents").select("size").eq("user_id", owner.user.id);
  const total = (used.data ?? []).reduce((sum, row) => sum + Number(row.size ?? 0), 0);
  if (total + file.size > storageUserLimitBytes()) {
    return NextResponse.json({ error: "This account has reached its storage limit." }, { status: 400 });
  }
  const mime = resolvedType(file);
  if (!mime) return NextResponse.json({ error: "Use a PDF, image, text, or CSV file." }, { status: 400 });
  if (!FOLDERS.has(folder)) return NextResponse.json({ error: "Choose a folder." }, { status: 400 });
  const service = createServiceSupabase() ?? owner.supabase;
  const id = crypto.randomUUID();
  const path = `${owner.user.id}/${id}-${safeName(file.name)}`;
  const upload = await service.storage.from("documents").upload(path, file, { upsert: false, contentType: mime });
  if (upload.error) return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  const insert = await owner.supabase.from("documents").insert({
    id,
    user_id: owner.user.id,
    name: file.name.slice(0, 180),
    folder,
    file_path: path,
    mime,
    size: file.size,
    expiry: null,
    notes: "",
    uploaded_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });
  if (insert.error) {
    await service.storage.from("documents").remove([path]);
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, id });
}
