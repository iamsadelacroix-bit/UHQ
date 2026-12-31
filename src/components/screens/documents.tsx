"use client";

import { useState } from "react";
import { formatShort } from "@/lib/dates";
import { nowIso, uid } from "@/lib/ids";
import { apiSend } from "@/lib/api-client";
import { useLife } from "@/lib/store";
import type { DocumentItem } from "@/lib/types";
import { Button, Card, Empty, Field, PageTitle, inputClass } from "../ui";

const FOLDERS: DocumentItem["folder"][] = ["ids", "work", "school", "health", "finance", "other"];
const LABELS: Record<DocumentItem["folder"], string> = {
  ids: "IDs",
  work: "Work",
  school: "School",
  health: "Health",
  finance: "Finance",
  other: "Other",
};

export function DocumentsScreen() {
  const { data, update, mode } = useLife();
  const [query, setQuery] = useState("");
  const [folder, setFolder] = useState<DocumentItem["folder"] | "all">("all");
  const [message, setMessage] = useState("");
  const used = data.documents.reduce((sum, item) => sum + item.size, 0);
  const rows = data.documents.filter((item) => (folder === "all" || item.folder === folder) && `${item.name} ${item.notes}`.toLowerCase().includes(query.toLowerCase()));

  async function onFile(file: File) {
    if (file.size > 10_000_000) return setMessage("Files must be under 10 MB.");
    const allowed = ["application/pdf", "image/png", "image/jpeg", "text/plain", "text/csv"];
    if (file.type && !allowed.includes(file.type)) return setMessage("Use a PDF, image, text, or CSV file.");
    if (mode === "demo") {
      const dataUrl = await fileToDataUrl(file);
      update((draft) => draft.documents.unshift({
        id: uid(), name: file.name, folder: folder === "all" ? "other" : folder, file_path: `demo/${file.name}`, mime: file.type || "application/octet-stream",
        size: file.size, expiry: null, notes: "", uploaded_at: nowIso(), data_url: dataUrl, updated_at: nowIso(),
      }));
      setMessage("Saved on this device.");
      return;
    }
    const body = new FormData();
    body.set("file", file);
    body.set("folder", folder === "all" ? "other" : folder);
    const response = await apiSend("/api/documents", "POST", body);
    if (!response.ok) setMessage("Upload failed. Try again.");
    else {
      setMessage("Uploaded.");
      window.location.reload();
    }
  }

  return (
    <div>
      <PageTitle title="Documents" subtitle="Private files. Opened only from this signed-in app." />
      {used > 800_000_000 ? <p className="mb-3 text-sm">Storage is almost full.</p> : null}
      <div className="mb-4 flex gap-2 overflow-x-auto">
        <button className={`tap shrink-0 rounded-full px-3 py-2 text-sm ${folder === "all" ? "chip-on" : "border border-[var(--line)] bg-[var(--surface)]"}`} onClick={() => setFolder("all")}>All</button>
        {FOLDERS.map((item) => (
          <button key={item} className={`tap shrink-0 rounded-full px-3 py-2 text-sm ${folder === item ? "chip-on" : "border border-[var(--line)] bg-[var(--surface)]"}`} onClick={() => setFolder(item)}>{LABELS[item]}</button>
        ))}
      </div>
      <div className="mb-4 grid gap-2 md:grid-cols-2">
        <input className={inputClass} placeholder="Search name or notes" value={query} onChange={(e) => setQuery(e.target.value)} />
        <Field label="Upload"><input className={inputClass} type="file" onChange={(e) => { const file = e.target.files?.[0]; if (file) void onFile(file); }} /></Field>
      </div>
      {message ? <p className="mb-3 text-sm">{message}</p> : null}
      {!rows.length ? <Empty title="Your private files can live here ✨ Upload the first document when you are ready." action={<Button onClick={() => document.querySelector<HTMLInputElement>('input[type="file"]')?.click()}>+ Add now</Button>} /> : null}
      <div className="grid gap-2">
        {rows.map((item) => (
          <Card key={item.id}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-medium">{item.name}</p>
                <p className="text-sm text-[var(--muted)]">{LABELS[item.folder]} · {item.size < 1024 ? `${item.size} B` : `${(item.size / 1024).toFixed(1)} KB`}{item.expiry ? ` · expires ${formatShort(item.expiry)}` : ""}</p>
              </div>
              {item.data_url ? <a className="text-sm text-[var(--brand)]" href={item.data_url} download={item.name}>Open</a> : <a className="text-sm text-[var(--brand)]" href={`/api/documents/${item.id}`}>Open</a>}
            </div>
            <div className="mt-3 grid gap-2 md:grid-cols-2">
              <Field label="Expiry">
                <input className={inputClass} type="date" value={item.expiry ?? ""} onChange={(event) => update((draft) => {
                  const row = draft.documents.find((doc) => doc.id === item.id);
                  if (row) row.expiry = event.target.value || null;
                })} />
              </Field>
              <Field label="Notes">
                <input className={inputClass} value={item.notes} onChange={(event) => update((draft) => {
                  const row = draft.documents.find((doc) => doc.id === item.id);
                  if (row) row.notes = event.target.value;
                })} />
              </Field>
            </div>
            <button className="mt-2 text-sm text-[var(--brand)]" onClick={() => update((draft) => { draft.documents = draft.documents.filter((doc) => doc.id !== item.id); })}>Delete</button>
          </Card>
        ))}
      </div>
    </div>
  );
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
