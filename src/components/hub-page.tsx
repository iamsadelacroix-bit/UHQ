"use client";

import { Pencil } from "lucide-react";
import { useState } from "react";
import { blankSection, layoutFor } from "@/lib/prefs";
import { nowIso, uid } from "@/lib/ids";
import { useLife } from "@/lib/store";
import type { PageSection, SectionKind } from "@/lib/types";
import { StickerLayer, StickerTray } from "./stickers";
import { Button, Card, Field, PageEditContext, inputClass } from "./ui";

export function HubPage({
  pageId,
  title,
  heading,
  subtitle,
  action,
  sections,
  hub = pageId,
}: {
  pageId: string;
  title: string;
  heading?: string;
  subtitle?: string;
  action?: React.ReactNode;
  sections: { id: string; title: string; node: React.ReactNode; span?: "full" }[];
  hub?: string;
}) {
  const { data, update } = useLife();
  const [editing, setEditing] = useState(false);
  const layout = layoutFor(data.settings.prefs, pageId);
  const nodes = new Map(sections.map((section) => [section.id, section]));

  function save(next: typeof layout) {
    update((draft) => {
      draft.settings.prefs.pages[pageId] = next;
    });
  }

  function move(index: number, direction: number) {
    const sectionsNext = [...layout.sections];
    const target = index + direction;
    if (target < 0 || target >= sectionsNext.length) return;
    [sectionsNext[index], sectionsNext[target]] = [sectionsNext[target], sectionsNext[index]];
    save({ ...layout, sections: sectionsNext });
  }

  return (
    <div className={`relative hub-${hub} page-enter`}>
      <StickerLayer pageId={pageId} editing={editing} />
      <header className="screen-header mb-4">
        <div className="screen-header-row">
          <p className="screen-kicker">{title}</p>
          <div className="header-actions">
            {action}
            <button
              className="icon-btn"
              aria-label={editing ? "Done" : "Edit layout"}
              onClick={() => setEditing((value) => !value)}
            >
              <Pencil size={16} />
            </button>
          </div>
        </div>
        <h1 className="screen-title" suppressHydrationWarning>{heading || layout.title || title}</h1>
        {subtitle ? <p className="screen-subtitle" suppressHydrationWarning>{subtitle}</p> : null}
      </header>

      {editing ? (
        <Card className="fixed inset-x-3 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-40 mx-auto grid max-h-[62vh] max-w-lg gap-3 overflow-auto md:inset-x-auto md:bottom-6 md:right-6 md:w-[28rem]">
          <Field label="Page name">
            <input className={inputClass} value={layout.title} onChange={(event) => save({ ...layout, title: event.target.value })} />
          </Field>
          <StickerTray pageId={pageId} />
          {layout.sections.map((section, index) => (
            <div key={section.id} className="rounded-2xl bg-[var(--primary-50)] p-3">
              <div className="flex flex-wrap items-center gap-2">
                <input className={`${inputClass} flex-1`} value={section.title} aria-label={`Rename ${section.title}`} onChange={(event) => {
                  const sectionsNext = layout.sections.map((item) => item.id === section.id ? { ...item, title: event.target.value } : item);
                  save({ ...layout, sections: sectionsNext });
                }} />
                <Button variant="ghost" onClick={() => move(index, -1)}>Up</Button>
                <Button variant="ghost" onClick={() => move(index, 1)}>Down</Button>
                <Button variant="soft" onClick={() => {
                  const sectionsNext = layout.sections.map((item) => item.id === section.id ? { ...item, hidden: !item.hidden } : item);
                  save({ ...layout, sections: sectionsNext });
                }}>{section.hidden ? "Show" : "Hide"}</Button>
              </div>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            {(["checklist", "tracker", "note", "list", "links"] as SectionKind[]).map((kind) => (
              <Button key={kind} variant="soft" onClick={() => save({ ...layout, sections: [...layout.sections, blankSection(kind, `New ${kind}`)] })}>Add {kind}</Button>
            ))}
            <Button variant="ghost" onClick={() => update((draft) => { delete draft.settings.prefs.pages[pageId]; })}>Reset page</Button>
          </div>
        </Card>
      ) : null}

      <div className="grid grid-cols-2 gap-3 md:gap-4">
        {layout.sections.map((section) => {
          if (section.hidden && !editing) return null;
          if (section.kind === "builtin") {
            const builtin = nodes.get(section.id);
            if (!builtin) return null;
            return (
              <section key={section.id} className={`${section.hidden ? "opacity-50" : ""} ${builtin.span === "full" ? "col-span-2" : ""}`}>
                {section.title !== builtin.title ? <h2 className="font-heading mb-2 text-xl">{section.title}</h2> : null}
                {builtin.node}
              </section>
            );
          }
          return <div key={section.id} className="col-span-2"><CustomSection pageId={pageId} section={section} /></div>;
        })}
        {sections.filter((section) => !layout.sections.some((item) => item.id === section.id)).map((section) => (
          <section key={section.id} className={section.span === "full" ? "col-span-2" : ""}>
            {section.node}
          </section>
        ))}
      </div>
    </div>
  );
}

function CustomSection({ pageId, section }: { pageId: string; section: PageSection }) {
  const { update } = useLife();
  const [text, setText] = useState("");

  function change(recipe: (item: PageSection) => void) {
    update((draft) => {
      const layout = layoutFor(draft.settings.prefs, pageId);
      const item = layout.sections.find((row) => row.id === section.id);
      if (!item) return;
      recipe(item);
      draft.settings.prefs.pages[pageId] = layout;
    });
  }

  return (
    <Card>
      <h2 className="font-heading text-xl">{section.title}</h2>
      {section.kind === "note" ? (
        <textarea className={`${inputClass} mt-3 min-h-24`} value={section.note} onChange={(event) => change((item) => { item.note = event.target.value; })} />
      ) : null}
      {section.kind === "tracker" ? (
        <div className="mt-3 flex items-center gap-3">
          <button className="tap rounded-full border border-[var(--line)] px-3" onClick={() => change((item) => { item.tracker.value = Math.max(0, item.tracker.value - 1); })}>−</button>
          <p className="font-heading text-3xl">{section.tracker.value}<span className="text-base text-[var(--muted)]"> / {section.tracker.goal} {section.tracker.unit}</span></p>
          <button className="tap rounded-full border border-[var(--line)] px-3" onClick={() => change((item) => { item.tracker.value += 1; })}>+</button>
        </div>
      ) : null}
      {section.kind === "checklist" || section.kind === "list" ? (
        <div className="mt-3 grid gap-2">
          {section.items.map((item) => (
            <label key={item.id} className="flex items-center gap-2 text-sm">
              {section.kind === "checklist" ? <input type="checkbox" checked={item.done} onChange={() => change((row) => {
                const found = row.items.find((entry) => entry.id === item.id);
                if (found) found.done = !found.done;
              })} /> : null}
              {item.text}
            </label>
          ))}
          <div className="flex gap-2">
            <input className={inputClass} value={text} onChange={(event) => setText(event.target.value)} aria-label={`Add to ${section.title}`} />
            <Button onClick={() => {
              if (!text.trim()) return;
              change((row) => { row.items.push({ id: uid(), text: text.trim(), done: false }); });
              setText("");
            }}>Add</Button>
          </div>
        </div>
      ) : null}
      {section.kind === "links" ? (
        <div className="mt-3 grid gap-2">
          {section.links.map((link) => <a key={link.id} className="text-sm font-medium text-[var(--brand)]" href={link.url}>{link.label}</a>)}
          <div className="flex gap-2">
            <input className={inputClass} value={text} placeholder="Label https://…" onChange={(event) => setText(event.target.value)} />
            <Button onClick={() => {
              const [label, url] = text.split(" ");
              if (!label || !url?.startsWith("http")) return;
              change((row) => { row.links.push({ id: uid(), label, url }); });
              setText("");
            }}>Add</Button>
          </div>
        </div>
      ) : null}
      <p className="sr-only">{nowIso()}</p>
    </Card>
  );
}

export function PageChrome({ pageId, title, children }: { pageId: string; title: string; children: React.ReactNode }) {
  const { data, update } = useLife();
  const [editing, setEditing] = useState(false);
  const layout = layoutFor(data.settings.prefs, pageId);
  const custom = layout.sections.filter((section) => section.kind !== "builtin");
  return (
    <PageEditContext.Provider value={{ editing, setEditing }}>
    <div className={`relative hub-${pageId} page-enter`}>
      <StickerLayer pageId={pageId} editing={editing} />
      {editing ? (
        <Card className="fixed inset-x-3 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-40 mx-auto grid max-h-[62vh] max-w-lg gap-3 overflow-auto md:inset-x-auto md:bottom-6 md:right-6 md:w-[28rem]">
          <p className="text-sm text-[var(--muted)]">Rename this page, add stickers, or tuck in a section of your own.</p>
          <Field label="Page name">
            <input className={inputClass} value={layout.title || title} onChange={(event) => update((draft) => {
              const next = layoutFor(draft.settings.prefs, pageId);
              next.title = event.target.value;
              draft.settings.prefs.pages[pageId] = next;
            })} />
          </Field>
          <StickerTray pageId={pageId} />
          <div className="flex flex-wrap gap-2">
            {(["checklist", "tracker", "note", "list", "links"] as SectionKind[]).map((kind) => (
              <Button key={kind} variant="soft" onClick={() => update((draft) => {
                const next = layoutFor(draft.settings.prefs, pageId);
                next.sections.push(blankSection(kind, `New ${kind}`));
                draft.settings.prefs.pages[pageId] = next;
              })}>Add {kind}</Button>
            ))}
            <Button variant="ghost" onClick={() => update((draft) => { delete draft.settings.prefs.pages[pageId]; })}>Reset page</Button>
          </div>
        </Card>
      ) : null}
      {children}
      <div className="mt-4 grid gap-4">
        {custom.filter((section) => !section.hidden || editing).map((section) => <CustomSection key={section.id} pageId={pageId} section={section} />)}
      </div>
    </div>
    </PageEditContext.Provider>
  );
}
