"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { formatShort, formatTime } from "@/lib/dates";
import { useToday } from "@/lib/clock";
import { nowIso, uid } from "@/lib/ids";
import { useLife } from "@/lib/store";
import { nextAfter, toggleTask } from "@/lib/tasks";
import type { HomeNote, Task } from "@/lib/types";
import { FormSheet } from "../form-sheet";
import { Button, Card, Empty, PageTitle, Tabs } from "../ui";
import { TaskEditor } from "./planner";

const REPEAT = { none: "", daily: "every day", weekly: "every week", monthly: "every month" };

export function TasksScreen() {
  const { data, update } = useLife();
  const [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState<Task | "new" | null>(null);
  const [note, setNote] = useState<HomeNote | "new" | null>(null);
  const [showDone, setShowDone] = useState(20);
  const { today } = useToday();
  const noteOpen = note === "new" ? null : note;

  const when = (task: Task) => task.date ?? task.due_date;
  const bySoonest = (a: Task, b: Task) => `${when(a) ?? "9999"}${a.start ?? "99"}`.localeCompare(`${when(b) ?? "9999"}${b.start ?? "99"}`);
  const visible = data.tasks.filter((task) => filter === "all" || (filter === "today" ? when(task) === today : task.hub_tag === filter));
  const open = visible.filter((task) => !task.done).sort(bySoonest);
  const groups = [
    { title: "Overdue", tasks: open.filter((task) => (when(task) ?? today) < today) },
    { title: "Today", tasks: open.filter((task) => when(task) === today) },
    { title: "Coming up", tasks: open.filter((task) => (when(task) ?? "") > today) },
    { title: "No date", tasks: open.filter((task) => !when(task)) },
  ];
  const done = visible.filter((task) => task.done).sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? ""));

  function row(task: Task) {
    const date = when(task);
    const late = !task.done && Boolean(date && date < today);
    const meta = [date && date !== today ? formatShort(date) : "", task.start ? formatTime(task.start) : "", REPEAT[task.repeat_rule]].filter(Boolean).join(" · ");
    return (
      <div key={task.id} className="plan-row">
        <button type="button" role="checkbox" aria-checked={task.done} aria-label={`Mark ${task.title} done`} className="plan-check" onClick={() => update((draft) => toggleTask(draft, task.id, today))}>
          <span className={`check-circle ${task.done ? "done" : ""}`}>{task.done ? <Check size={14} /> : null}</span>
        </button>
        <button type="button" className="min-w-0 flex-1 py-2 text-left" aria-label={`Edit ${task.title}`} onClick={() => setEditing(task)}>
          <span className={`block font-medium ${task.done ? "line-through opacity-60" : ""}`}>{task.title}</span>
          {meta ? <span className={`block text-sm ${late ? "font-semibold text-[var(--danger)]" : "text-[var(--muted)]"}`}>{meta}</span> : null}
        </button>
        {late && task.repeat_rule !== "none" ? <button type="button" className="tap px-2 text-sm font-semibold text-[var(--brand)]" aria-label={`Skip ${task.title} this time`} onClick={() => update((draft) => {
          const item = draft.tasks.find((entry) => entry.id === task.id);
          if (!item) return;
          item.date = nextAfter(item, today);
          item.due_date = item.date;
          item.updated_at = nowIso();
        })}>Skip</button> : null}
      </div>
    );
  }

  return (
    <div>
      <PageTitle title="Tasks & Home" subtitle="One list for chores and everything else." action={<Button onClick={() => setEditing("new")}>Add task</Button>} />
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
      {!visible.length ? <Empty title="Your task list is clear ✨ Add the next thing when you are ready." action={<Button onClick={() => setEditing("new")}>+ Add now</Button>} /> : null}
      {groups.map((group) => group.tasks.length ? (
        <Card key={group.title} className="mb-3">
          <h2 className="font-heading text-xl">{group.title}</h2>
          {group.tasks.map(row)}
        </Card>
      ) : null)}
      {done.length ? (
        <Card className="mb-3">
          <h2 className="font-heading text-xl">Completed</h2>
          {done.slice(0, showDone).map(row)}
          {done.length > showDone ? <Button variant="ghost" className="mt-2" onClick={() => setShowDone(showDone + 50)}>Show older</Button> : null}
        </Card>
      ) : null}
      <Card className="mt-4">
        <h2 className="font-heading text-xl">Home notes</h2>
        {data.home_notes.map((item) => (
          <button key={item.id} type="button" className="money-line" aria-label={`Edit note ${item.title}`} onClick={() => setNote(item)}>
            <b className="block">{item.title}</b>
            {item.body ? <span className="block text-sm text-[var(--muted)]">{item.body}</span> : null}
          </button>
        ))}
        <Button className="mt-3" variant="soft" onClick={() => setNote("new")}>+ Add note</Button>
      </Card>
      {editing ? <TaskEditor key={editing === "new" ? "new" : editing.id} task={editing === "new" ? null : editing} onClose={() => setEditing(null)} /> : null}
      {note ? (
        <FormSheet
          title={noteOpen ? "Edit note" : "Add note"}
          onClose={() => setNote(null)}
          start={noteOpen ? { title: noteOpen.title, body: noteOpen.body } : {}}
          fields={[{ key: "title", label: "Title", required: true }, { key: "body", label: "Details", type: "textarea" }]}
          onSave={(values) => update((draft) => {
            const item = draft.home_notes.find((entry) => entry.id === noteOpen?.id);
            if (item) Object.assign(item, values, { updated_at: nowIso() });
            else draft.home_notes.unshift({ id: uid(), title: values.title, body: values.body, updated_at: nowIso() });
          })}
          onDelete={noteOpen ? () => update((draft) => { draft.home_notes = draft.home_notes.filter((entry) => entry.id !== noteOpen.id); }) : undefined}
          deleteLabel="Delete note"
        />
      ) : null}
    </div>
  );
}
