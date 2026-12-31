"use client";

import { useRef, useState } from "react";
import { nowIso, uid } from "@/lib/ids";
import { useLife } from "@/lib/store";
import type { Sticker } from "@/lib/types";

export const STICKER_KINDS = [
  "bow", "heart", "star", "flower", "sparkle", "moon", "leaf", "butterfly",
  "cherry", "cloud", "rainbow", "tulip", "daisy", "sun", "pearl", "berry",
  "ribbon", "mushroom",
] as const;

function Die({ children }: { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 72 72" className="h-full w-full" aria-hidden>
      <g fill="none" stroke="#fff" strokeWidth="7" strokeLinejoin="round" strokeLinecap="round">
        {children}
      </g>
      {children}
    </svg>
  );
}

export function StickerArt({ kind, image }: { kind: string; image?: string }) {
  if (image) {
    return (
      <span className="grid h-full w-full place-items-center rounded-[22px] bg-white p-1 shadow-[0_6px_14px_rgba(40,30,20,0.12)]">
        <img src={image} alt="" className="h-full w-full rounded-[18px] object-contain" />
      </span>
    );
  }
  if (kind === "bow") {
    return <Die><path d="M36 34c-10-14-26-12-26 0 10 2 16 8 18 16 4-8 6-10 8-16Z" fill="#f0a8ba" /><path d="M36 34c10-14 26-12 26 0-10 2-16 8-18 16-4-8-6-10-8-16Z" fill="#e0899e" /><circle cx="36" cy="36" r="6" fill="#c45d78" /><path d="M30 42c-2 8-6 14-12 18M42 42c2 8 6 14 12 18" stroke="#c45d78" strokeWidth="3" /></Die>;
  }
  if (kind === "heart") {
    return <Die><path d="M36 60S12 44 12 28c0-8 6-14 14-14 6 0 9 4 10 4s4-4 10-4c8 0 14 6 14 14 0 16-24 32-24 32Z" fill="#ef8aa2" /></Die>;
  }
  if (kind === "star") {
    return <Die><path d="M36 8 43 26h20L48 38l6 20-18-12-18 12 6-20L9 26h20Z" fill="#f0cc62" /></Die>;
  }
  if (kind === "flower") {
    return <Die><circle cx="36" cy="22" r="10" fill="#f4bfd0" /><circle cx="50" cy="32" r="10" fill="#e7a0b0" /><circle cx="44" cy="48" r="10" fill="#f4bfd0" /><circle cx="28" cy="48" r="10" fill="#e7a0b0" /><circle cx="22" cy="32" r="10" fill="#f4bfd0" /><circle cx="36" cy="36" r="7" fill="#f3d27a" /></Die>;
  }
  if (kind === "sparkle") {
    return <Die><path d="M36 6c2 14 8 20 22 22-14 2-20 8-22 22-2-14-8-20-22-22 14-2 20-8 22-22Z" fill="#7eb7c4" /><path d="M54 42c1 6 4 8 10 10-6 2-9 4-10 10-1-6-4-8-10-10 6-2 9-4 10-10Z" fill="#f0a8ba" /></Die>;
  }
  if (kind === "moon") {
    return <Die><path d="M44 10a26 26 0 1 0 14 46A22 22 0 0 1 44 10Z" fill="#c9d7ea" /></Die>;
  }
  if (kind === "leaf") {
    return <Die><path d="M14 44C20 18 44 12 60 14c-2 20-14 40-38 44-4-4-8-8-8-14Z" fill="#86c09a" /><path d="M22 48c10-10 18-18 32-28" stroke="#3f6d52" strokeWidth="2.5" /></Die>;
  }
  if (kind === "butterfly") {
    return <Die><path d="M34 36c-12-18-28-12-26 2 10 2 16 10 20 16 2-6 4-12 6-18Z" fill="#d7b4e0" /><path d="M38 36c12-18 28-12 26 2-10 2-16 10-20 16-2-6-4-12-6-18Z" fill="#c49ad4" /><path d="M36 20v32" stroke="#6d4d78" strokeWidth="2.5" /></Die>;
  }
  if (kind === "cherry") {
    return <Die><path d="M36 18c8 8 10 16 4 22" stroke="#6a9a62" strokeWidth="3" /><circle cx="28" cy="46" r="12" fill="#e36b7a" /><circle cx="46" cy="48" r="11" fill="#d45468" /></Die>;
  }
  if (kind === "cloud") {
    return <Die><path d="M22 46h30a12 12 0 0 0 0-24 16 16 0 0 0-30-2 12 12 0 0 0 0 26Z" fill="#d7e8f4" /></Die>;
  }
  if (kind === "rainbow") {
    return <Die><path d="M14 48a22 22 0 0 1 44 0" stroke="#f0a8ba" strokeWidth="6" /><path d="M20 48a16 16 0 0 1 32 0" stroke="#f0cc62" strokeWidth="6" /><path d="M26 48a10 10 0 0 1 20 0" stroke="#7eb7c4" strokeWidth="6" /></Die>;
  }
  if (kind === "tulip") {
    return <Die><path d="M36 18c-10 8-12 20-4 26h8c8-6 6-18-4-26Z" fill="#ef8aa2" /><path d="M36 44v16" stroke="#6a9a62" strokeWidth="3" /><path d="M36 52c-8 0-12 6-12 6" stroke="#6a9a62" strokeWidth="3" /></Die>;
  }
  if (kind === "daisy") {
    return <Die><circle cx="36" cy="20" r="8" fill="#fff6d8" /><circle cx="50" cy="30" r="8" fill="#fff6d8" /><circle cx="46" cy="46" r="8" fill="#fff6d8" /><circle cx="26" cy="46" r="8" fill="#fff6d8" /><circle cx="22" cy="30" r="8" fill="#fff6d8" /><circle cx="36" cy="34" r="7" fill="#f0cc62" /></Die>;
  }
  if (kind === "sun") {
    return <Die><circle cx="36" cy="36" r="12" fill="#f0cc62" /><path d="M36 10v8M36 54v8M10 36h8M54 36h8M18 18l6 6M48 48l6 6M54 18l-6 6M24 48l-6 6" stroke="#e0b84a" strokeWidth="3" /></Die>;
  }
  if (kind === "pearl") {
    return <Die><circle cx="36" cy="36" r="16" fill="#f4eef6" /><circle cx="30" cy="30" r="5" fill="#fff" /></Die>;
  }
  if (kind === "berry") {
    return <Die><circle cx="28" cy="40" r="10" fill="#c45d78" /><circle cx="42" cy="42" r="11" fill="#a84d68" /><circle cx="36" cy="30" r="9" fill="#d46b86" /><path d="M36 18c4 4 4 8 0 10" stroke="#6a9a62" strokeWidth="3" /></Die>;
  }
  if (kind === "ribbon") {
    return <Die><path d="M18 22h36v16H18Z" fill="#7eb7c4" /><path d="M24 38 18 58l12-8 6 8 6-8 12 8-6-20" fill="#6aa3b8" /></Die>;
  }
  return <Die><path d="M20 40c0-14 32-14 32 0H20Z" fill="#e7a0b0" /><rect x="30" y="40" width="12" height="16" rx="4" fill="#f4e0c8" /><circle cx="30" cy="34" r="3" fill="#fff" /><circle cx="42" cy="32" r="2.5" fill="#fff" /></Die>;
}

export function StickerLayer({ pageId, editing }: { pageId: string; editing: boolean }) {
  const { data, update } = useLife();
  const stickers = data.stickers.filter((item) => item.page_id === pageId);
  const drag = useRef<{ id: string } | null>(null);
  const layer = useRef<HTMLDivElement>(null);

  function point(event: React.PointerEvent, size: number) {
    const rect = layer.current?.getBoundingClientRect();
    if (!rect) return { x: 4, y: 4 };
    const x = ((event.clientX - rect.left - size / 2) / rect.width) * 100;
    const y = ((event.clientY - rect.top - size / 2) / rect.height) * 100;
    return { x: Math.max(-8, Math.min(96, x)), y: Math.max(0, Math.min(94, y)) };
  }

  function patch(id: string, recipe: (item: Sticker) => void) {
    update((draft) => {
      const item = draft.stickers.find((row) => row.id === id);
      if (!item) return;
      recipe(item);
      item.updated_at = nowIso();
    });
  }

  return (
    <div ref={layer} data-sticker-page={pageId} className="pointer-events-none absolute inset-0 z-20" aria-hidden={!editing}>
      {stickers.map((sticker) => {
        const legacy = sticker.x > 100 || sticker.y > 100;
        return (
        <div
          key={sticker.id}
          className={`absolute drop-shadow-[0_6px_10px_rgba(40,30,20,0.12)] ${editing ? "pointer-events-auto cursor-grab" : "pointer-events-none"}`}
          style={{ left: legacy ? sticker.x : `${sticker.x}%`, top: legacy ? sticker.y : `${sticker.y}%`, width: sticker.size, height: sticker.size, transform: `rotate(${sticker.rotation}deg)`, touchAction: editing ? "none" : undefined }}
          onPointerDown={(event) => {
            if (!editing) return;
            drag.current = { id: sticker.id };
            (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (!editing || drag.current?.id !== sticker.id) return;
            const next = point(event, sticker.size);
            patch(sticker.id, (item) => { item.x = next.x; item.y = next.y; });
          }}
          onPointerUp={() => { drag.current = null; }}
        >
          <StickerArt kind={sticker.kind} image={sticker.image} />
          {editing ? (
            <div className={`absolute -bottom-8 flex gap-1 ${sticker.x > 50 ? "right-0" : "left-0"}`}>
              <button className="rounded-full bg-[var(--surface)] px-2 text-xs" aria-label="Make sticker smaller" onClick={() => patch(sticker.id, (item) => { item.size = Math.max(28, item.size - 8); })}>−</button>
              <button className="rounded-full bg-[var(--surface)] px-2 text-xs" aria-label="Make sticker larger" onClick={() => patch(sticker.id, (item) => { item.size = Math.min(140, item.size + 8); })}>+</button>
              <button className="rounded-full bg-[var(--surface)] px-2 text-xs" aria-label="Rotate sticker" onClick={() => patch(sticker.id, (item) => { item.rotation = (item.rotation + 15) % 360; })}>↻</button>
              <button className="rounded-full bg-[var(--surface)] px-2 text-xs" onClick={() => update((draft) => { draft.stickers = draft.stickers.filter((row) => row.id !== sticker.id); })}>Remove</button>
            </div>
          ) : null}
        </div>
        );
      })}
    </div>
  );
}

export function StickerTray({ pageId }: { pageId: string }) {
  const { data, update } = useLife();
  const [open, setOpen] = useState(false);
  const placed = data.stickers.filter((item) => item.page_id === pageId);

  function add(kind: string, image = "") {
    update((draft) => {
      const count = draft.stickers.filter((item) => item.page_id === pageId).length;
      const size = 46;
      const layer = document.querySelector(`[data-sticker-page="${pageId}"]`);
      const rect = layer?.getBoundingClientRect();
      const edges = [
        { screenX: window.innerWidth - size + 10, screenY: 228 },
        { screenX: -8, screenY: 404 },
        { screenX: window.innerWidth - size + 10, screenY: 612 },
        { screenX: -8, screenY: 760 },
      ];
      const edge = edges[count % edges.length];
      let x = count % 2 ? -2 : 88;
      let y = 18 + (count % edges.length) * 16;
      if (rect && rect.width > 0 && rect.height > 0) {
        x = ((edge.screenX - rect.left) / rect.width) * 100;
        y = ((edge.screenY - rect.top) / rect.height) * 100;
      }
      draft.stickers.push({
        id: uid(),
        page_id: pageId,
        kind,
        image,
        x: Math.max(-8, Math.min(96, x)),
        y: Math.max(1, Math.min(94, y)),
        size,
        rotation: count % 2 ? 8 : -10,
        updated_at: nowIso(),
      });
    });
  }

  async function upload(file: File) {
    if (!file.type.startsWith("image/") || file.size > 400_000) return;
    const image = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ""));
      reader.readAsDataURL(file);
    });
    add("custom", image);
  }

  return (
    <div className="mb-3">
      <div className="flex flex-wrap gap-3">
        <button className="tap text-sm font-medium text-[var(--brand)]" onClick={() => setOpen((value) => !value)}>{open ? "Hide stickers" : "Add stickers"}</button>
        {placed.length ? null : <button className="tap text-sm font-medium text-[var(--brand)]" onClick={() => {
          const spots = [
            { kind: "bow", x: 78, y: 8, rotation: 14 },
            { kind: "star", x: 86, y: 22, rotation: 12 },
            { kind: "heart", x: 70, y: 28, rotation: -8 },
            { kind: "flower", x: 4, y: 42, rotation: -16 },
          ];
          update((draft) => {
            if (draft.stickers.some((item) => item.page_id === pageId)) return;
            for (const spot of spots) {
              draft.stickers.push({ id: uid(), page_id: pageId, kind: spot.kind, image: "", x: spot.x, y: spot.y, size: 46, rotation: spot.rotation, updated_at: nowIso() });
            }
          });
        }}>Suggested placements</button>}
      </div>
      {placed.length ? (
        <div className="mt-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold">On this page. Tap one to take it off.</p>
            <button type="button" className="tap shrink-0 text-sm font-semibold text-[var(--danger)]" onClick={() => update((draft) => { draft.stickers = draft.stickers.filter((item) => item.page_id !== pageId); })}>Remove all</button>
          </div>
          <div className="mt-1 flex flex-wrap gap-2">
            {placed.map((item) => (
              <button key={item.id} type="button" className="press relative h-12 w-12 rounded-2xl bg-[var(--surface)] p-1" aria-label={`Take off ${item.kind} sticker`} onClick={() => update((draft) => { draft.stickers = draft.stickers.filter((row) => row.id !== item.id); })}>
                <StickerArt kind={item.kind} image={item.image} />
                <span className="sticker-x" aria-hidden>×</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {open ? (
        <div className="mt-2 grid grid-cols-6 gap-2 sm:grid-cols-9">
          {STICKER_KINDS.map((kind) => (
            <button key={kind} className="press h-12 w-12 rounded-2xl bg-[var(--surface)] p-1" aria-label={`Add ${kind} sticker`} onClick={() => add(kind)}>
              <StickerArt kind={kind} />
            </button>
          ))}
          <label className="tap grid h-12 place-items-center rounded-2xl border border-[var(--line)] px-2 text-xs">
            Upload
            <input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(file); }} />
          </label>
        </div>
      ) : null}
    </div>
  );
}
