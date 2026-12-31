"use client";

import Link from "next/link";
import { useState } from "react";
import { coverage, pairedDays, shortSleepSpendPattern } from "@/lib/insights";
import { useToday } from "@/lib/clock";
import { nowIso, uid } from "@/lib/ids";
import { formatMoney } from "@/lib/money";
import { useLife } from "@/lib/store";
import { Button, Card, Empty, Field, PageTitle, Progress, inputClass } from "../ui";

export function InsightsScreen() {
  const { data, update } = useLife();
  const { today } = useToday();
  const [range, setRange] = useState(14);
  const [question, setQuestion] = useState("");
  const rows = pairedDays(data, range, today);
  const cover = coverage(data, 60, today);
  const pattern = shortSleepSpendPattern(data, today);
  const hide = data.settings.hide_amounts;
  const hasAny = data.checkins.length || data.transactions.length;
  const maxSpend = Math.max(1, ...rows.map((row) => row.spend ?? 0));

  return (
    <div className="hub-insights page-enter">
      <PageTitle title="Insights" subtitle="Health and spending side by side. Patterns are labeled as patterns, not causes." />
      {!hasAny ? <Empty title="Insights grow with you ✨ Log a check-in or a spend and this view will start to fill in." action={<Link href="/wellness"><Button>+ Add now</Button></Link>} /> : null}
      <div className="mb-4 flex gap-2 overflow-x-auto">
        {[7, 14, 30, 60].map((days) => (
          <button key={days} className={`tap press shrink-0 rounded-full px-3 py-2 text-sm font-medium ${range === days ? "chip-on" : "border border-[var(--line)] bg-[var(--surface)]"}`} onClick={() => setRange(days)}>
            {days} days
          </button>
        ))}
      </div>
      <Card>
        <h2 className="font-heading text-xl">Side by side</h2>
        <svg className="mt-3 h-52 w-full" viewBox="0 0 320 150" role="img" aria-label="Spending and mood">
          <defs>
            <linearGradient id="spendFill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--primary-600)" />
              <stop offset="100%" stopColor="var(--primary-200)" />
            </linearGradient>
          </defs>
          <line x1="28" y1="12" x2="28" y2="118" stroke="var(--line)" />
          <line x1="28" y1="118" x2="308" y2="118" stroke="var(--line)" />
          <text x="4" y="20" fontSize="9" fill="var(--muted)">High</text>
          <text x="4" y="118" fontSize="9" fill="var(--muted)">0</text>
          {rows.map((row, index) => {
            const width = 270 / Math.max(rows.length, 1);
            const spendH = row.spend == null ? 0 : Math.max(3, (row.spend / maxSpend) * 88);
            const moodH = row.mood == null ? 0 : row.mood * 16;
            const x = 32 + index * width;
            return (
              <g key={row.date}>
                <rect x={x} y={118 - spendH} width={Math.max(3, width * 0.35)} height={spendH || 2} rx="3" fill="url(#spendFill)" />
                <rect x={x + width * 0.4} y={118 - moodH} width={Math.max(3, width * 0.35)} height={moodH || 2} rx="3" fill="var(--secondary-600)" />
              </g>
            );
          })}
          <text x="32" y="136" fontSize="9" fill="var(--muted)">{rows[0] ? new Date(`${rows[0].date}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) : ""}</text>
          <text x="236" y="136" fontSize="9" fill="var(--muted)">{rows.at(-1) ? new Date(`${rows.at(-1)!.date}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) : ""}</text>
        </svg>
        <div className="mt-2 flex gap-4 text-xs">
          <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-[var(--primary-600)]" />Spending</span>
          <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-[var(--secondary-600)]" />Mood</span>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-[var(--muted)]"><th className="py-1">Day</th><th>Mood</th><th>Sleep</th><th>Exercise</th><th>Spending</th></tr>
            </thead>
            <tbody>
              {rows.filter((row) => row.mood != null || row.sleep != null || row.spend != null).map((row) => (
                <tr key={row.date} className="border-t border-[var(--line)]">
                  <td className="py-1">{new Date(`${row.date}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}</td>
                  <td>{row.mood ?? "—"}</td>
                  <td>{row.sleep ?? "—"}</td>
                  <td>{row.exercise ?? "—"}</td>
                  <td>{row.spend == null ? "—" : formatMoney(row.spend, hide)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card className="mt-4">
        <h2 className="font-heading text-xl">Coverage</h2>
        <p className="mt-2 text-sm">{cover.both} days have both a check-in and spending. {cover.checkins} check-in days. {cover.spendDays} spending days. Missing spending days are left out.</p>
        <div className="mt-3"><Progress value={(cover.both / 60) * 100} /></div>
      </Card>
      <Card className="mt-4">
        <h2 className="font-heading text-xl">Chosen questions</h2>
        {data.insight_questions.map((item) => (
          <div key={item.id} className="mt-3 rounded-2xl bg-[var(--page)] p-3">
            <p className="font-medium">{item.question}</p>
            <p className="mt-1 text-sm">{item.question.toLowerCase().includes("short sleep") ? pattern.message : "This question is saved. A pattern appears after enough paired days."}</p>
          </div>
        ))}
        <div className="mt-3 grid gap-2 md:grid-cols-[1fr_auto]">
          <Field label="Add a question"><input className={inputClass} value={question} onChange={(event) => setQuestion(event.target.value)} /></Field>
          <Button className="self-end" onClick={() => {
            if (!question.trim()) return;
            update((draft) => draft.insight_questions.push({ id: uid(), question: question.trim(), updated_at: nowIso() }));
            setQuestion("");
          }}>Save question</Button>
        </div>
      </Card>
      {data.assistant_notes.filter((note) => note.kind === "insight").map((note) => (
        <Card key={note.id} className="mt-4">
          <h2 className="font-heading text-xl">Assistant note</h2>
          <p className="mt-2 text-sm">{note.body}</p>
        </Card>
      ))}
    </div>
  );
}
