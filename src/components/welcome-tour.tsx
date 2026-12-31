"use client";

import { useRef, useState } from "react";
import { Button, Card } from "@/components/ui";

const CARDS = [
  {
    title: "Welcome to Life HQ",
    body: "Your whole life in one gorgeous place. Today, plans, care, money, and the small joys stay private to this account.",
  },
  {
    title: "Start with Today",
    body: "Set up Today and your routines, then plan the week. Add appointments when something needs a time.",
  },
  {
    title: "Keep the day kind",
    body: "Log water, meals, and mood. Track money and paydays so the week feels a little clearer.",
  },
  {
    title: "Make it yours",
    body: "Ask the AI life coach, then open Design Studio for themes and stickers. On iPhone, use Share, then Add to Home Screen.",
  },
];

export function WelcomeTour({ onDone }: { onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const startX = useRef<number | null>(null);
  const card = CARDS[index];
  const last = index === CARDS.length - 1;

  function go(next: number) {
    setIndex(Math.max(0, Math.min(CARDS.length - 1, next)));
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[color-mix(in_srgb,var(--primary-900)_28%,transparent)] p-4" role="dialog" aria-modal="true" aria-labelledby="welcome-tour-title">
      <Card
        className="grid w-full max-w-md gap-4"
        onTouchStart={(event) => {
          startX.current = event.changedTouches[0]?.clientX ?? null;
        }}
        onTouchEnd={(event) => {
          const start = startX.current;
          const end = event.changedTouches[0]?.clientX;
          startX.current = null;
          if (start == null || end == null) return;
          if (end - start < -40) go(index + 1);
          if (end - start > 40) go(index - 1);
        }}
      >
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--brand)]">First look · {index + 1} of {CARDS.length}</p>
        <h2 id="welcome-tour-title" className="font-heading text-4xl">{card.title}</h2>
        <p className="text-base">{card.body}</p>
        <div className="flex justify-center gap-2" aria-hidden>
          {CARDS.map((item, itemIndex) => (
            <span key={item.title} className={`h-2 w-2 rounded-full ${itemIndex === index ? "bg-[var(--brand)]" : "bg-[var(--line)]"}`} />
          ))}
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" className="flex-1" onClick={onDone}>Skip</Button>
          <Button className="flex-1" onClick={() => (last ? onDone() : go(index + 1))}>{last ? "Let’s go" : "Next"}</Button>
        </div>
      </Card>
    </div>
  );
}
