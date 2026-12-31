"use client";

import { useState } from "react";
import { formatShort } from "@/lib/dates";
import { nowIso, uid } from "@/lib/ids";
import { apiSend } from "@/lib/api-client";
import { useLife } from "@/lib/store";
import type { DocumentItem } from "@/lib/types";
import { FormSheet } from "../form-sheet";
import { Button, Card, Empty, PageTitle, inputClass } from "../ui";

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
  const { data, update, mode, refresh } = useLife();
  const [editing, setEditing] = useState<DocumentItem | null>(null);
  const [busy, setBusy] = useState(false);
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
    setBusy(true);
    setMessage("Uploading…");
    const response = await apiSend("/api/documents", "POST", body).catch(() => null);
    const payload = await response?.json().catch(() => ({}));
    setBusy(false);
    if (!response) return setMessage("No connection. Your file was not uploaded. Try again when you are online.");
    if (!response.ok) return setMessage(payload?.error ?? "Upload failed. Try again.");
    await refresh();
    setMessage("Uploaded.");
  }

  return (
    <div>
      <PageTitle title="Documents" subtitle="Your private files. Only you can open them." />
      {used > 800_000_000 ? <p className="mb-3 text-sm">Storage is almost full.</p> : null}
      <div className="mb-4 flex gap-2 overflow-x-auto">
        <button className={`tap shrink-0 rounded-full px-3 py-2 text-sm ${folder === "all" ? "chip-on" : "border border-[var(--line)] bg-[var(--surface)]"}`} onClick={() => setFolder("all")}>All</button>
        {FOLDERS.map((item) => (
          <button key={item} className={`tap shrink-0 rounded-full px-3 py-2 text-sm ${folder === item ? "chip-on" : "border border-[var(--line)] bg-[var(--surface)]"}`} onClick={() => setFolder(item)}>{LABELS[item]}</button>
        ))}
      </div>
      <label className={`btn-primary tap press mb-4 flex w-full cursor-pointer items-center justify-center rounded-2xl px-4 py-2 text-sm font-medium ${busy ? "opacity-50" : ""}`}>
        {busy ? "Uploading…" : "+ Upload a file"}
        <input id="document-file" className="sr-only" aria-label="Upload" type="file" disabled={busy} onChange={(e) => { const file = e.target.files?.[0]; if (file) void onFile(file); e.target.value = ""; }} />
      </label>
      {data.documents.length ? <input className={`${inputClass} mb-4`} type="search" aria-label="Search documents" placeholder="Search name or notes" value={query} onChange={(e) => setQuery(e.target.value)} /> : null}
      {message ? <p className="mb-3 text-sm font-semibold" role="status">{message}</p> : null}
      {data.documents.length && !rows.length ? <p className="text-sm">Nothing here matches.</p> : null}
      {!data.documents.length ? <Empty title="Your private files can live here ✨ Upload the first document when you are ready." action={<Button onClick={() => document.getElementById("document-file")?.click()}>+ Add now</Button>} /> : null}
      <div className="grid gap-2">
        {rows.map((item) => (
          <Card key={item.id}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-medium">{item.name}</p>
                <p className="text-sm text-[var(--muted)]">{LABELS[item.folder]} · {item.size < 1024 ? `${item.size} B` : item.size < 1_048_576 ? `${Math.round(item.size / 1024)} KB` : `${(item.size / 1_048_576).toFixed(1)} MB`}{item.expiry ? ` · expires ${formatShort(item.expiry)}` : ""}</p>
              </div>
              {item.data_url ? <a className="tap inline-flex items-center px-2 text-sm font-semibold text-[var(--brand)]" href={item.data_url} download={item.name}>Open</a> : <a className="tap inline-flex items-center px-2 text-sm font-semibold text-[var(--brand)]" href={`/api/documents/${item.id}`}>Open</a>}
            </div>
            {item.notes ? <p className="mt-2 text-sm">{item.notes}</p> : null}
            <Button className="mt-3" variant="ghost" aria-label={`Edit ${item.name}`} onClick={() => setEditing(item)}>Edit</Button>
          </Card>
        ))}
      </div>
      {editing ? (
        <FormSheet
          title="Edit document"
          onClose={() => setEditing(null)}
          start={{ name: editing.name, folder: editing.folder, expiry: editing.expiry ?? "", notes: editing.notes }}
          fields={[{ key: "name", label: "Name", required: true }, { key: "folder", label: "Folder", type: "select", options: FOLDERS.map((id) => ({ id, label: LABELS[id] })) }, { key: "expiry", label: "Expires (optional)", type: "date" }, { key: "notes", label: "Notes (optional)", type: "textarea" }]}
          onSave={(values) => update((draft) => {
            const row = draft.documents.find((doc) => doc.id === editing.id);
            if (row) Object.assign(row, { name: values.name, folder: values.folder, expiry: values.expiry || null, notes: values.notes, updated_at: nowIso() });
          })}
          onDelete={() => update((draft) => { draft.documents = draft.documents.filter((doc) => doc.id !== editing.id); })}
          deleteLabel="Delete document"
        />
      ) : null}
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
