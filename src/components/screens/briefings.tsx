"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { formatShort } from "@/lib/dates";
import { useToday } from "@/lib/clock";
import { generateBriefing } from "@/lib/briefings";
import { nowIso, uid } from "@/lib/ids";
import { useLife } from "@/lib/store";
import type { BriefingType } from "@/lib/types";
import { ConfirmButton } from "../form-sheet";
import { Button, Card, Empty, PageTitle } from "../ui";

export function BriefingsScreen() {
  const { data, update } = useLife();
  const { today, clock } = useToday();
  const focus = useSearchParams().get("item") ?? "";
  const notes = data.assistant_notes.filter((note) => note.kind === "briefing");

  useEffect(() => {
    if (!focus) return;
    document.getElementById(`briefing-${focus}`)?.scrollIntoView({ block: "center" });
  }, [focus]);

  function ensure(type: BriefingType) {
    update((draft) => {
      const existing = draft.briefings.find((item) => item.date === today && item.type === type);
      const text = generateBriefing(draft, type, today, clock);
      if (existing) {
        existing.generated_text = text;
        existing.read_at = nowIso();
        existing.updated_at = nowIso();
      } else {
        draft.briefings.unshift({ id: uid(), type, date: today, generated_text: text, read_at: nowIso(), updated_at: nowIso() });
      }
    });
  }

  return (
    <div>
      <PageTitle title="Briefings" subtitle="A short read on your day. Tap one to write it fresh." />
      <div className="mb-4 flex gap-2 overflow-x-auto">
        <Button className="shrink-0" onClick={() => ensure("morning")}>Morning</Button>
        <Button className="shrink-0" variant="soft" onClick={() => ensure("afternoon")}>2 PM</Button>
        <Button className="shrink-0" variant="ghost" onClick={() => ensure("sunday")}>Sunday roundup</Button>
      </div>
      {!data.briefings.length && !notes.length ? <Empty title="Your briefing is ready whenever you are ✨ Open today’s note and start the day gently." action={<Button onClick={() => ensure("morning")}>+ Add now</Button>} /> : null}
      <div className="grid gap-3">
        {data.briefings.map((item) => (
          <div key={item.id} id={`briefing-${item.id}`} className={focus === item.id ? "is-target" : ""}>
          <Card>
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-heading text-xl capitalize">{item.type === "afternoon" ? "2 PM" : item.type} · {formatShort(item.date)}</h2>
              {!item.read_at ? <span className="rounded-full bg-[var(--accent-100)] px-2 py-1 text-xs font-medium">Unread</span> : null}
            </div>
            <ul className="mt-3 grid gap-2">
              {item.generated_text.split("\n").filter(Boolean).map((line) => (
                <li key={line} className="rounded-2xl bg-[var(--page)] px-3 py-2 text-sm">{line}</li>
              ))}
            </ul>
            <div className="mt-3"><ConfirmButton label="Delete" onConfirm={() => update((draft) => { draft.briefings = draft.briefings.filter((row) => row.id !== item.id); })} /></div>
          </Card>
          </div>
        ))}
      </div>
      {notes.map((note) => (
        <Card key={note.id} className="mt-3">
          <h2 className="font-heading text-xl">Assistant note</h2>
          <p className="mt-2 text-sm">{note.body}</p>
        </Card>
      ))}
    </div>
  );
}
