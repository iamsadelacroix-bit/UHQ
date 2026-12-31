"use client";

import { ChevronDown, ChevronUp } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "./ui";

/**
 * The tools for changing a page. It sits at the bottom of the screen, outside the page itself,
 * so it can never cover the only way out, and it folds down to show what is underneath.
 */
export function EditPanel({ title, onDone, children }: { title: string; onDone: () => void; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !document.querySelector("[role=dialog]")) onDone(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onDone]);
  return createPortal(
    <section className="edit-panel" aria-label={`Editing ${title}`}>
      <div className="edit-panel-bar">
        <p className="min-w-0 flex-1 truncate font-semibold">Editing {title}</p>
        <button type="button" className="icon-btn" aria-label={open ? "Fold tools away" : "Show tools"} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <ChevronDown size={18} aria-hidden /> : <ChevronUp size={18} aria-hidden />}</button>
        <Button onClick={onDone}>Done</Button>
      </div>
      {open ? <div className="edit-panel-tools">{children}</div> : null}
    </section>,
    document.body,
  );
}
