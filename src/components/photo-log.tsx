"use client";

import { Camera } from "lucide-react";
import { useRef, useState } from "react";
import { apiSend } from "@/lib/api-client";
import type { CaptureItem } from "@/lib/capture";
import { shrinkImage } from "@/lib/shrink-image";
import { useLife } from "@/lib/store";
import { useReady } from "@/lib/use-ai";
import { AiConsent } from "./ai-consent";
import { Button } from "./ui";

/** Take or choose a photo and have it read. Shows nothing until photo reading is set up. */
export function PhotoLog({ kind, onItem }: { kind: "receipt" | "meal"; onItem: (item: CaptureItem) => void }) {
  const { data, update } = useLife();
  const ready = useReady("/api/photo");
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  if (!ready) return null;

  async function read(file: File) {
    setProblem("");
    setBusy(true);
    try {
      const image = await shrinkImage(file).catch(() => null);
      if (!image) return setProblem("That photo could not be opened. Try another one.");
      const response = await apiSend("/api/photo", "POST", { kind, image });
      const payload = await response.json().catch(() => null);
      if (response.ok && payload?.item) return onItem(payload.item);
      setProblem(payload?.error ?? "That photo could not be read just now. You can type it instead.");
    } catch {
      setProblem("No connection. You can type it instead.");
    } finally {
      setBusy(false);
    }
  }

  if (!data.settings.prefs.coach.photoConsent) {
    return (
      <AiConsent onAgree={() => update((draft) => { draft.settings.prefs.coach.photoConsent = true; })}>
        Want to log this with a photo? Your photo would go to Anthropic, the company that makes the Claude AI, to be read. Life HQ does not keep it.
      </AiConsent>
    );
  }
  return (
    <div className="grid gap-2">
      <input ref={input} className="sr-only" type="file" accept="image/*" aria-label={kind === "receipt" ? "Receipt photo" : "Meal photo"} tabIndex={-1} onChange={(event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (file) void read(file);
      }} />
      <Button variant="soft" disabled={busy} onClick={() => input.current?.click()}><Camera size={18} aria-hidden /> {busy ? "Reading your photo…" : kind === "receipt" ? "Snap a receipt" : "Snap your meal"}</Button>
      {problem ? <p className="text-sm font-semibold text-[var(--danger)]" role="alert">{problem}</p> : null}
    </div>
  );
}
