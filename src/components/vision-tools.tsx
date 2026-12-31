"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { apiFetch, apiSend } from "@/lib/api-client";
import { coachSafetyReply } from "@/lib/coach-safety";
import { shrinkImage } from "@/lib/shrink-image";
import { useLife } from "@/lib/store";
import { useReady } from "@/lib/use-ai";
import { draftStatements, STARTER_PICTURES, VISION_QUESTIONS, type VisionAnswers } from "@/lib/vision";
import { AiConsent } from "./ai-consent";
import { Button, Field, Modal, inputClass } from "./ui";

/** Three questions, then three statements to keep or tweak. */
export function StatementGuide({ year, onSave, onClose }: { year: number; onSave: (body: string) => void; onClose: () => void }) {
  const { data, update } = useLife();
  const ai = useReady("/api/vision");
  const consent = data.settings.prefs.coach.visionConsent === true;
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<VisionAnswers>({ tuesday: "", words: "", more: "" });
  const [drafts, setDrafts] = useState<string[] | null>(null);
  const [kept, setKept] = useState<string[]>([]);
  const [tweak, setTweak] = useState<{ index: number; body: string } | null>(null);
  const [own, setOwn] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const question = VISION_QUESTIONS[step];

  async function next() {
    if (step < VISION_QUESTIONS.length - 1) return setStep(step + 1);
    const plain = draftStatements(answers, year);
    if (!plain.length) return setProblem("Answer at least one question and your statements will write themselves.");
    const safety = coachSafetyReply(Object.values(answers).join("\n"));
    if (safety) return setProblem(safety);
    let found: string[] = [];
    if (ai && consent) {
      setBusy(true);
      try {
        const response = await apiSend("/api/vision", "POST", { answers, year });
        if (response.ok) found = (await response.json()).statements ?? [];
      } catch {
        // No signal, or the AI is resting: the phone writes them instead.
      }
      setBusy(false);
    }
    setDrafts(found.length === 3 ? found : plain);
  }

  function keep(index: number, body: string) {
    const text = body.trim();
    if (!text) return;
    onSave(text);
    setDrafts((drafts ?? []).map((draft, at) => at === index ? text : draft));
    setKept([...kept, text]);
    setTweak(null);
  }

  if (own !== null) {
    return (
      <Modal title="New statement" open onClose={onClose}>
        <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); if (!own.trim()) return; onSave(own.trim()); onClose(); }}>
          <Field label="Statement"><textarea className={inputClass} rows={3} value={own} onChange={(event) => setOwn(event.target.value)} /></Field>
          <Button type="submit" disabled={!own.trim()}>Save</Button>
        </form>
      </Modal>
    );
  }

  return (
    <Modal title="New statement" open onClose={onClose}>
      {drafts ? (
        <div className="grid gap-3">
          <p className="text-sm text-[var(--muted)]">Keep the ones that sound like you.</p>
          {drafts.map((draft, index) => (
            <div key={index} className="rounded-2xl border border-[var(--line)] p-3" role="group" aria-label={`Statement ${index + 1}`}>
              {tweak?.index === index ? (
                <div className="grid gap-2">
                  <textarea className={inputClass} rows={3} aria-label="Change the words" autoFocus value={tweak.body} onChange={(event) => setTweak({ index, body: event.target.value })} />
                  <Button disabled={!tweak.body.trim()} onClick={() => keep(index, tweak.body)}>Keep this one</Button>
                </div>
              ) : (
                <>
                  <p className="font-heading text-lg">{draft}</p>
                  {kept.includes(draft) ? <p className="mt-2 text-sm font-semibold text-[var(--brand)]">On your board ✓</p> : (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button onClick={() => keep(index, draft)}>Keep this one</Button>
                      <Button variant="soft" onClick={() => setTweak({ index, body: draft })}>Tweak it</Button>
                    </div>
                  )}
                </>
              )}
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            {kept.length ? <Button onClick={onClose}>Done</Button> : null}
            <Button variant="ghost" onClick={() => { setDrafts(null); setKept([]); setTweak(null); setStep(0); }}>Change my answers</Button>
          </div>
        </div>
      ) : (
        <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); void next(); }}>
          <p className="text-sm font-semibold text-[var(--brand)]">Question {step + 1} of {VISION_QUESTIONS.length}</p>
          <Field label={question.ask(year)}>
            <textarea key={question.key} className={inputClass} rows={3} maxLength={300} autoFocus placeholder={question.hint} value={answers[question.key]} onChange={(event) => { setProblem(""); setAnswers({ ...answers, [question.key]: event.target.value }); }} />
          </Field>
          {problem ? <p className="text-sm font-semibold" role="alert">{problem}</p> : null}
          {ai && !consent && step === VISION_QUESTIONS.length - 1 ? (
            <AiConsent onAgree={() => update((draft) => { draft.settings.prefs.coach.visionConsent = true; })}>Want AI to write these? Your three answers would go to Anthropic, the company that makes the Claude AI.</AiConsent>
          ) : null}
          <Button type="submit" disabled={busy}>{busy ? "Writing…" : step === VISION_QUESTIONS.length - 1 ? "Write my statements" : answers[question.key].trim() ? "Next" : "Skip this one"}</Button>
          <div className="flex flex-wrap gap-2">
            {step ? <Button variant="ghost" onClick={() => { setProblem(""); setStep(step - 1); }}>Back</Button> : null}
            <Button variant="ghost" onClick={() => setOwn("")}>Write my own</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

interface Found { id: number; label: string; by: string; page: string; small: string; large: string }
const pass = (src: string) => `/api/images?${new URLSearchParams({ src })}`;

/** Add a picture from search, from the ones that come with the app, or from the phone. */
export function PictureSheet({ onAdd, onPhone, onClose }: { onAdd: (picture: string, label: string) => void; onPhone: () => void; onClose: () => void }) {
  const ready = useReady("/api/images", "ready");
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<Found[] | null>(null);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");

  async function search() {
    if (!query.trim()) return;
    setNote("");
    setBusy("search");
    const response = await apiFetch(`/api/images?${new URLSearchParams({ q: query })}`).catch(() => null);
    const payload = await response?.json().catch(() => null);
    setBusy("");
    if (!response?.ok) return setNote(payload?.error ?? "No connection. Try again when you are online.");
    setFound(payload.photos);
    if (!payload.photos.length) setNote("Nothing came up. Try simpler words, like “cozy kitchen”.");
  }

  async function add(src: string, label: string) {
    setNote("");
    setBusy(src);
    try {
      const response = await apiFetch(src);
      if (!response.ok) throw new Error("not found");
      onAdd(await shrinkImage(await response.blob()), label);
      onClose();
    } catch {
      setBusy("");
      setNote("That picture did not come through. Try another one.");
    }
  }

  const tiles = found?.map((photo) => ({ key: String(photo.id), show: pass(photo.small), src: pass(photo.large), label: photo.label, photo })) ?? STARTER_PICTURES.map((item) => ({ key: item.src, show: item.src, src: item.src, label: item.label, photo: null }));

  return (
    <Modal title="Add a picture" open onClose={onClose}>
      <div className="grid gap-3">
        {ready ? (
          <form className="flex gap-2" role="search" onSubmit={(event) => { event.preventDefault(); void search(); }}>
            <input className={inputClass} type="search" aria-label="Search pictures" placeholder="Beach house, calm bedroom…" maxLength={80} value={query} onChange={(event) => setQuery(event.target.value)} />
            <Button type="submit" aria-label="Search" disabled={busy === "search"}><Search size={18} aria-hidden /></Button>
          </form>
        ) : null}
        <Button variant={ready ? "soft" : "primary"} onClick={onPhone}>Choose from my phone</Button>
        {note ? <p className="text-sm font-semibold" role="status">{note}</p> : null}
        {tiles.length ? <p className="text-sm text-[var(--muted)]">{found ? "Tap one to add it." : "Or start with one of these."}</p> : null}
        <div className="pick-grid">
          {tiles.map((tile) => (
            <div key={tile.key}>
              <button type="button" className="press" aria-label={`Add picture: ${tile.label}`} disabled={Boolean(busy)} onClick={() => void add(tile.src, tile.photo ? "" : tile.label)}>
                <img src={tile.show} alt="" loading="lazy" />
              </button>
              {tile.photo ? <a className="text-xs text-[var(--muted)]" href={tile.photo.page} target="_blank" rel="noreferrer">{tile.photo.by}</a> : null}
            </div>
          ))}
        </div>
        {ready ? <p className="text-xs text-[var(--muted)]">Photos provided by <a className="underline" href="https://www.pexels.com" target="_blank" rel="noreferrer">Pexels</a>, which sees the words you search but not who you are.</p> : null}
      </div>
    </Modal>
  );
}
