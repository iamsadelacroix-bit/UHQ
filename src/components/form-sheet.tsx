"use client";

import { useState } from "react";
import { parseAmount } from "@/lib/money";
import { Button, Field, Modal, inputClass } from "./ui";

export interface SheetField {
  key: string;
  label: string;
  type?: "text" | "money" | "number" | "date" | "time" | "textarea" | "select";
  options?: { id: string; label: string }[];
  required?: boolean;
  /** Lets a money field hold 0. */
  zero?: boolean;
  min?: number;
  max?: number;
}

/** One small form for adding or changing something. Money comes back as a plain number, or "" when left blank. */
export function FormSheet({ title, fields, start = {}, saveLabel = "Save", onSave, onClose, onDelete, deleteLabel = "Delete", children }: {
  title: string;
  fields: SheetField[];
  start?: Record<string, string>;
  saveLabel?: string;
  onSave: (values: Record<string, string>) => string | void;
  onClose: () => void;
  onDelete?: () => void;
  deleteLabel?: string;
  children?: React.ReactNode;
}) {
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((field) => [field.key, start[field.key] ?? field.options?.[0]?.id ?? ""])));
  const [problem, setProblem] = useState("");

  function save() {
    const clean: Record<string, string> = {};
    for (const field of fields) {
      const text = (values[field.key] ?? "").trim();
      clean[field.key] = text;
      if (!text) {
        if (field.required) return setProblem(`${field.label} is still empty.`);
        continue;
      }
      if (field.type === "money") {
        const amount = parseAmount(text) ?? (field.zero && Number(text.replace("$", "")) === 0 ? 0 : null);
        if (amount == null) return setProblem(`${field.label} needs to be an amount, like 25 or 25.50.`);
        clean[field.key] = String(amount);
      }
      if (field.type === "number") {
        const number = Number(text);
        if (!Number.isFinite(number) || number < (field.min ?? 0) || number > (field.max ?? Infinity)) {
          return setProblem(field.max == null ? `${field.label} needs to be a number.` : `${field.label} needs to be from ${field.min ?? 0} to ${field.max}.`);
        }
      }
    }
    const refused = onSave(clean);
    if (refused) return setProblem(refused);
    onClose();
  }

  return (
    <Modal title={title} open onClose={onClose}>
      <form className="grid gap-3" noValidate onSubmit={(event) => { event.preventDefault(); save(); }}>
        {fields.map((field) => {
          const shared = { value: values[field.key], onChange: (event: { target: { value: string } }) => { setProblem(""); setValues({ ...values, [field.key]: event.target.value }); } };
          return (
            <Field key={field.key} label={field.label}>
              {field.type === "select" ? <select className={inputClass} {...shared}>{field.options?.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select>
                : field.type === "textarea" ? <textarea className={inputClass} rows={3} {...shared} />
                : <input className={inputClass} type={field.type === "date" || field.type === "time" ? field.type : "text"} inputMode={field.type === "money" || field.type === "number" ? "decimal" : undefined} {...shared} />}
            </Field>
          );
        })}
        {children}
        {problem ? <p className="text-sm font-semibold text-[var(--danger)]" role="alert">{problem}</p> : null}
        <Button type="submit">{saveLabel}</Button>
        {onDelete ? <ConfirmButton label={deleteLabel} onConfirm={() => { onDelete(); onClose(); }} /> : null}
      </form>
    </Modal>
  );
}

/** Asks once more, in place, before doing something that removes things. */
export function ConfirmButton({ label, name, question = "Yes, delete it", onConfirm }: { label: string; name?: string; question?: string; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <Button variant="ghost" aria-label={name} onClick={() => setAsking(true)}>{label}</Button>;
  return (
    <span className="flex flex-wrap gap-2">
      <Button variant="danger" onClick={() => { setAsking(false); onConfirm(); }}>{question}</Button>
      <Button variant="soft" onClick={() => setAsking(false)}>Keep it</Button>
    </span>
  );
}
