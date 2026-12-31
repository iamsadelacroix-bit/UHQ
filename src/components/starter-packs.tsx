"use client";

import { Check } from "lucide-react";
import { STARTER_PACKS } from "@/lib/starter-packs";

export function StarterPacks({ chosen = "", onPick }: { chosen?: string; onPick: (id: string) => void }) {
  return (
    <div className="grid gap-2" role="group" aria-label="Starter packs">
      {STARTER_PACKS.map((pack) => (
        <button key={pack.id} type="button" aria-pressed={chosen === pack.id} className={`pack-card press ${chosen === pack.id ? "on" : ""}`} onClick={() => onPick(pack.id)}>
          <span className="flex items-center justify-between gap-2 font-semibold">{pack.name}{chosen === pack.id ? <Check size={18} aria-hidden /> : null}</span>
          <span className="block text-sm">{pack.line}</span>
          <span className="mt-1 block text-sm text-[var(--muted)]">{pack.habits.map((habit) => habit.name).join(" · ")} · plus a morning routine</span>
        </button>
      ))}
    </div>
  );
}
