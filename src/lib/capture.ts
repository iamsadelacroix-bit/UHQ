export const CAPTURE_KINDS = ["task", "appointment", "expense", "meal", "water", "note"] as const;
export type CaptureKind = (typeof CAPTURE_KINDS)[number];

export interface CaptureItem {
  kind: CaptureKind;
  title: string;
  date: string;
  time: string | null;
  amount: number | null;
}

/** Keeps only well-formed items from the model, so nothing unexpected reaches saved data. */
export function cleanCaptureItems(raw: unknown, today: string): CaptureItem[] {
  if (!Array.isArray(raw)) return [];
  const items: CaptureItem[] = [];
  for (const entry of raw.slice(0, 20)) {
    if (!entry || typeof entry !== "object") continue;
    const row = entry as Record<string, unknown>;
    const kind = CAPTURE_KINDS.find((value) => value === row.kind);
    const title = typeof row.title === "string" ? row.title.trim().slice(0, 200) : "";
    if (!kind || !title) continue;
    const date = typeof row.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(row.date) && !Number.isNaN(Date.parse(row.date)) ? row.date : today;
    const time = typeof row.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(row.time) ? row.time : null;
    const value = typeof row.amount === "number" && Number.isFinite(row.amount) ? Math.abs(row.amount) : null;
    const amount = value && value <= 1_000_000 ? value : null;
    if ((kind === "expense" || kind === "water") && !amount) continue;
    items.push({ kind, title, date, time, amount });
  }
  return items;
}
