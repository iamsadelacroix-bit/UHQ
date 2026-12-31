"use client";

import { useState } from "react";
import { nextRepeatDate } from "@/lib/dates";
import { useToday } from "@/lib/clock";
import { nowIso, uid } from "@/lib/ids";
import { useLife } from "@/lib/store";
import type { HubTag, Task } from "@/lib/types";
import { Button, Card, Empty, Field, PageTitle, Tabs, inputClass } from "../ui";

export function TasksScreen() {
  const { data, update } = useLife();
  const [filter, setFilter] = useState("all");
  const [title, setTitle] = useState("");
  const [tag, setTag] = useState<HubTag>("home");
  const [repeat, setRepeat] = useState<Task["repeat_rule"]>("none");
  const [undo, setUndo] = useState<Task | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const { today } = useToday();

  const visible = data.tasks.filter((task) => {
    if (filter === "today") return task.date === today || task.due_date === today;
    if (filter === "all") return true;
    return task.hub_tag === filter;
  });
  const overdue = visible.filter((task) => !task.done && task.due_date && task.due_date < today);
  const open = visible.filter((task) => !task.done && (!task.due_date || task.due_date >= today));
  const done = visible.filter((task) => task.done);

  function complete(task: Task) {
    update((draft) => {
      const item = draft.tasks.find((row) => row.id === task.id);
      if (!item) return;
      item.done = true;
      item.completed_at = nowIso();
      if (item.repeat_rule !== "none" && item.date) {
        const next = nextRepeatDate(item.date, item.repeat_rule);
        draft.tasks.unshift({ ...item, id: uid(), date: next, due_date: next, done: false, completed_at: null, updated_at: nowIso() });
      }
    });
  }

  function startEdit(task: Task) {
    setEditing(task.id);
    setDraftTitle(task.title);
  }

  function saveEdit() {
    const titleNext = draftTitle.trim();
    if (!editing || !titleNext) return;
    update((draft) => {
      const item = draft.tasks.find((row) => row.id === editing);
      if (!item) return;
      item.title = titleNext;
      item.updated_at = nowIso();
    });
    setEditing(null);
  }

  function remove(task: Task) {
    setUndo(task);
    update((draft) => {
      draft.tasks = draft.tasks.filter((row) => row.id !== task.id);
    });
    window.setTimeout(() => setUndo((current) => (current?.id === task.id ? null : current)), 10000);
  }

  return (
    <div>
      <PageTitle title="Tasks & Home" subtitle="One list for chores and everything else." />
      <Tabs
        value={filter}
        onChange={setFilter}
        items={[
          { id: "all", label: "All" },
          { id: "today", label: "Today" },
          { id: "home", label: "Home" },
          { id: "work", label: "Work" },
          { id: "personal", label: "Personal" },
          { id: "career", label: "Career" },
        ]}
      />
      <Card className="mb-4">
        <div className="grid gap-2 md:grid-cols-4">
          <Field label="New task"><input id="new-task" className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
          <Field label="Tag">
            <select className={inputClass} value={tag} onChange={(e) => setTag(e.target.value as HubTag)}>
              <option value="home">Home</option><option value="work">Work</option><option value="personal">Personal</option><option value="career">Career</option>
            </select>
          </Field>
          <Field label="Repeat">
            <select className={inputClass} value={repeat} onChange={(e) => setRepeat(e.target.value as Task["repeat_rule"])}>
              <option value="none">None</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option>
            </select>
          </Field>
          <div className="flex items-end">
            <Button onClick={() => {
              if (!title.trim()) return;
              update((draft) => draft.tasks.unshift({
                id: uid(), title: title.trim(), notes: "", date: today, start: null, end: null, priority_rank: null, done: false,
                hub_tag: tag, repeat_rule: repeat, due_date: today, completed_at: null, updated_at: nowIso(),
              }));
              setTitle("");
            }}>Add task</Button>
          </div>
        </div>
      </Card>
      {!visible.length ? <Empty title="Your task list is clear ✨ Add the next thing when you are ready." action={<Button onClick={() => document.getElementById("new-task")?.focus()}>+ Add now</Button>} /> : null}
      {overdue.length ? <Section title="Overdue" tasks={overdue} editing={editing} draftTitle={draftTitle} onEdit={startEdit} onDraft={setDraftTitle} onSave={saveEdit} onDone={complete} onDelete={remove} onSkip={(task) => update((draft) => {
        const item = draft.tasks.find((row) => row.id === task.id);
        if (item && item.repeat_rule !== "none" && item.date) {
          item.date = nextRepeatDate(item.date, item.repeat_rule);
          item.due_date = item.date;
        }
      })} /> : null}
      <Section title="Open" tasks={open} editing={editing} draftTitle={draftTitle} onEdit={startEdit} onDraft={setDraftTitle} onSave={saveEdit} onDone={complete} onDelete={remove} />
      <Section title="Completed" tasks={done} editing={editing} draftTitle={draftTitle} onEdit={startEdit} onDraft={setDraftTitle} onSave={saveEdit} onDone={(task) => update((draft) => {
        const item = draft.tasks.find((row) => row.id === task.id);
        if (item) { item.done = false; item.completed_at = null; }
      })} onDelete={remove} />
      <Card className="mt-4">
        <h2 className="font-heading text-xl">Home notes</h2>
        {data.home_notes.map((note) => (
          <div key={note.id} className="mt-2 flex justify-between gap-2 text-sm">
            <span>{note.title}{note.body ? ` · ${note.body}` : ""}</span>
            <button className="text-[var(--brand)]" onClick={() => update((draft) => { draft.home_notes = draft.home_notes.filter((row) => row.id !== note.id); })}>Delete</button>
          </div>
        ))}
      </Card>
      {undo ? (
        <div className="btn-primary fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full px-4 py-2 text-sm">
          Deleted. <button className="underline" onClick={() => { update((draft) => draft.tasks.unshift(undo)); setUndo(null); }}>Undo</button>
        </div>
      ) : null}
    </div>
  );
}

function Section({ title, tasks, editing, draftTitle, onEdit, onDraft, onSave, onDone, onDelete, onSkip }: {
  title: string;
  tasks: Task[];
  editing: string | null;
  draftTitle: string;
  onEdit: (task: Task) => void;
  onDraft: (value: string) => void;
  onSave: () => void;
  onDone: (task: Task) => void;
  onDelete: (task: Task) => void;
  onSkip?: (task: Task) => void;
}) {
  if (!tasks.length) return null;
  return (
    <Card className="mb-3">
      <h2 className="font-heading text-xl">{title}</h2>
      {tasks.map((task) => (
        <div key={task.id} className="mt-3 flex items-center justify-between gap-2 text-sm">
          {editing === task.id ? (
            <input className={inputClass} aria-label="Edit task" value={draftTitle} onChange={(event) => onDraft(event.target.value)} />
          ) : (
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={task.done} onChange={() => onDone(task)} />
              <span>{task.title}{task.repeat_rule !== "none" ? ` · ${task.repeat_rule}` : ""}{task.hub_tag ? ` · ${task.hub_tag}` : ""}</span>
            </label>
          )}
          <div className="flex gap-2">
            {editing === task.id ? <button className="text-[var(--brand)]" onClick={onSave}>Save</button> : <button className="text-[var(--brand)]" aria-label={`Edit ${task.title}`} onClick={() => onEdit(task)}>Edit</button>}
            {onSkip && task.repeat_rule !== "none" ? <button className="text-[var(--brand)]" onClick={() => onSkip(task)}>Skip</button> : null}
            <button className="text-[var(--brand)]" aria-label={`Delete ${task.title}`} onClick={() => onDelete(task)}>Delete</button>
          </div>
        </div>
      ))}
    </Card>
  );
}
