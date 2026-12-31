import { importHash } from "./money";
import { selectAll } from "./persist";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface ImportFailure {
  kind: string;
  index: number;
  error: string;
}

export interface ImportResult {
  ok: boolean;
  accounts: { created: number; updated: number };
  transactions: { created: number; updated: number };
  events: { created: number; updated: number };
  bills: { created: number; updated: number };
  debts: { created: number; updated: number };
  notes: { created: number; updated: number };
  appointments: { created: number; updated: number };
  routines: { created: number; updated: number };
  beauty: { created: number; updated: number };
  vision: { created: number; updated: number };
  brain_dump: { created: number; updated: number };
  failures: ImportFailure[];
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function money(value: unknown): number | null {
  const amount = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : NaN;
  return Number.isFinite(amount) ? amount : null;
}

function emptyCounts() {
  return { created: 0, updated: 0 };
}

export function validateImport(body: unknown): { ok: true; value: Record<string, unknown[]> } | { ok: false; failures: ImportFailure[] } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, failures: [{ kind: "body", index: 0, error: "Send a JSON object." }] };
  }
  const input = body as Record<string, unknown>;
  const failures: ImportFailure[] = [];
  const value: Record<string, unknown[]> = {};
  for (const key of ["accounts", "transactions", "events", "bills", "debts", "notes", "appointments", "routines", "beauty", "vision", "brain_dump"]) {
    const rows = input[key];
    if (rows == null) {
      value[key] = [];
      continue;
    }
    if (!Array.isArray(rows)) {
      failures.push({ kind: key, index: 0, error: `${key} must be a list.` });
      value[key] = [];
      continue;
    }
    value[key] = rows;
  }
  value.accounts.forEach((row, index) => {
    const item = row as Record<string, unknown>;
    if (!text(item.name)) failures.push({ kind: "accounts", index, error: "Account name is required." });
    if (item.balance != null && money(item.balance) == null) failures.push({ kind: "accounts", index, error: "Balance must be a number." });
    if (item.as_of != null && !DATE.test(String(item.as_of))) failures.push({ kind: "accounts", index, error: "as_of must be YYYY-MM-DD." });
  });
  value.transactions.forEach((row, index) => {
    const item = row as Record<string, unknown>;
    if (!DATE.test(String(item.date ?? ""))) failures.push({ kind: "transactions", index, error: "Transaction date must be YYYY-MM-DD." });
    if (money(item.amount) == null) failures.push({ kind: "transactions", index, error: "Amount must be a number." });
    if (!text(item.description)) failures.push({ kind: "transactions", index, error: "Description is required." });
  });
  value.events.forEach((row, index) => {
    const item = row as Record<string, unknown>;
    if (!text(item.title)) failures.push({ kind: "events", index, error: "Event title is required." });
    if (!DATE.test(String(item.date ?? ""))) failures.push({ kind: "events", index, error: "Event date must be YYYY-MM-DD." });
    if (item.start != null && item.start !== "" && !TIME.test(String(item.start))) failures.push({ kind: "events", index, error: "Start must be HH:MM." });
  });
  value.bills.forEach((row, index) => {
    const item = row as Record<string, unknown>;
    if (!text(item.name)) failures.push({ kind: "bills", index, error: "Bill name is required." });
    if (money(item.amount) == null) failures.push({ kind: "bills", index, error: "Bill amount must be a number." });
    if (!DATE.test(String(item.due_date ?? ""))) failures.push({ kind: "bills", index, error: "Bill due date must be YYYY-MM-DD." });
  });
  value.debts.forEach((row, index) => {
    const item = row as Record<string, unknown>;
    if (!text(item.creditor)) failures.push({ kind: "debts", index, error: "Creditor is required." });
    if (money(item.current_balance) == null) failures.push({ kind: "debts", index, error: "Current balance must be a number." });
  });
  value.notes.forEach((row, index) => {
    const item = row as Record<string, unknown>;
    if (item.kind !== "briefing" && item.kind !== "insight") failures.push({ kind: "notes", index, error: "Note kind must be briefing or insight." });
    if (!text(item.body)) failures.push({ kind: "notes", index, error: "Note body is required." });
  });
  value.appointments.forEach((row, index) => {
    const item = row as Record<string, unknown>;
    if (!text(item.title)) failures.push({ kind: "appointments", index, error: "Appointment title is required." });
    if (!DATE.test(String(item.date ?? ""))) failures.push({ kind: "appointments", index, error: "Appointment date must be YYYY-MM-DD." });
  });
  value.routines.forEach((row, index) => {
    const item = row as Record<string, unknown>;
    if (!text(item.title)) failures.push({ kind: "routines", index, error: "Routine title is required." });
    if (item.cadence != null && item.cadence !== "daily" && item.cadence !== "weekly") failures.push({ kind: "routines", index, error: "Cadence must be daily or weekly." });
  });
  value.beauty.forEach((row, index) => {
    const item = row as Record<string, unknown>;
    if (!text(item.name)) failures.push({ kind: "beauty", index, error: "Beauty item name is required." });
    if (item.interval_unit != null && !["days", "weeks", "months"].includes(String(item.interval_unit))) {
      failures.push({ kind: "beauty", index, error: "Interval unit must be days, weeks, or months." });
    }
  });
  value.vision.forEach((row, index) => {
    const item = row as Record<string, unknown>;
    if (!text(item.body) && !text(item.title)) failures.push({ kind: "vision", index, error: "Vision statement or title is required." });
  });
  value.brain_dump.forEach((row, index) => {
    const item = row as Record<string, unknown>;
    if (!text(item.body)) failures.push({ kind: "brain_dump", index, error: "Brain dump text is required." });
  });
  if (failures.length) return { ok: false, failures };
  return { ok: true, value };
}

function daysBetween(a: string, b: string): number {
  return Math.abs((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86400000);
}

export async function applyImport(supabase: SupabaseClient, userId: string, body: unknown): Promise<ImportResult> {
  const checked = validateImport(body);
  const result: ImportResult = {
    ok: true,
    accounts: emptyCounts(),
    transactions: emptyCounts(),
    events: emptyCounts(),
    bills: emptyCounts(),
    debts: emptyCounts(),
    notes: emptyCounts(),
    appointments: emptyCounts(),
    routines: emptyCounts(),
    beauty: emptyCounts(),
    vision: emptyCounts(),
    brain_dump: emptyCounts(),
    failures: checked.ok ? [] : checked.failures,
  };
  if (!checked.ok) {
    result.ok = false;
    return result;
  }
  const stamp = new Date().toISOString();
  const accounts = await selectAll(supabase, "accounts", userId);
  const transactions = await selectAll(supabase, "transactions", userId);
  const events = await selectAll(supabase, "calendar_events", userId);
  const bills = await selectAll(supabase, "bills", userId);
  const debts = await selectAll(supabase, "debts", userId);
  const notes = await selectAll(supabase, "assistant_notes", userId);

  for (const [index, raw] of checked.value.accounts.entries()) {
    const item = raw as Record<string, unknown>;
    const existing = accounts.find((row) =>
      (item.id && row.id === item.id) ||
      (item.plaid_account_id && row.plaid_account_id === item.plaid_account_id) ||
      (String(row.name).toLowerCase() === text(item.name).toLowerCase() && String(row.institution ?? "").toLowerCase() === text(item.institution).toLowerCase()),
    );
    const row = {
      id: existing?.id ?? (typeof item.id === "string" ? item.id : crypto.randomUUID()),
      user_id: userId,
      name: text(item.name),
      type: text(item.type) || existing?.type || "checking",
      balance: money(item.balance) ?? existing?.balance ?? 0,
      as_of: text(item.as_of) || existing?.as_of || stamp.slice(0, 10),
      institution: text(item.institution) || existing?.institution || "",
      plaid_item_id: item.plaid_item_id ?? existing?.plaid_item_id ?? null,
      plaid_account_id: item.plaid_account_id ?? existing?.plaid_account_id ?? null,
      updated_at: stamp,
    };
    const saved = await supabase.from("accounts").upsert(row, { onConflict: "user_id,id" });
    if (saved.error) result.failures.push({ kind: "accounts", index, error: saved.error.message });
    else if (existing) result.accounts.updated += 1;
    else {
      result.accounts.created += 1;
      accounts.push(row);
    }
  }

  for (const [index, raw] of checked.value.transactions.entries()) {
    const item = raw as Record<string, unknown>;
    const accountName = text(item.account) || "import";
    const amount = money(item.amount) ?? 0;
    const date = String(item.date);
    const description = text(item.description);
    const hash = text(item.import_hash) || importHash(accountName, date, amount, description);
    const pending = Boolean(item.pending);
    const existing = transactions.find((row) =>
      (item.plaid_transaction_id && row.plaid_transaction_id === item.plaid_transaction_id) ||
      row.import_hash === hash ||
      (row.pending === true && !pending && String(row.description).toLowerCase() === description.toLowerCase() && Number(row.amount) === amount && daysBetween(String(row.date), date) <= 5),
    );
    const row = {
      id: existing?.id ?? crypto.randomUUID(),
      user_id: userId,
      account_id: item.account_id ?? existing?.account_id ?? null,
      date,
      description,
      amount,
      category: text(item.category) || existing?.category || "Other",
      pending,
      source: "import_api",
      import_hash: hash,
      plaid_transaction_id: item.plaid_transaction_id ?? existing?.plaid_transaction_id ?? null,
      updated_at: stamp,
    };
    const saved = existing
      ? await supabase.from("transactions").update(row).eq("id", String(existing.id)).eq("user_id", userId)
      : await supabase.from("transactions").insert(row);
    if (saved.error) result.failures.push({ kind: "transactions", index, error: saved.error.message });
    else if (existing) {
      result.transactions.updated += 1;
      Object.assign(existing, row);
    } else {
      result.transactions.created += 1;
      transactions.push(row);
    }
  }

  for (const [index, raw] of checked.value.events.entries()) {
    const item = raw as Record<string, unknown>;
    const existing = events.find((row) =>
      (item.id && row.id === item.id) ||
      (item.external_id && row.external_id === item.external_id) ||
      (!item.id && !item.external_id && String(row.title) === text(item.title) && String(row.date) === String(item.date) && String(row.start ?? "") === String(item.start ?? "")),
    );
    const row = {
      id: existing?.id ?? (typeof item.id === "string" ? item.id : crypto.randomUUID()),
      user_id: userId,
      title: text(item.title),
      date: String(item.date),
      start: item.start ? String(item.start) : null,
      end: item.end ? String(item.end) : null,
      source: "manual",
      external_id: item.external_id ?? existing?.external_id ?? null,
      location: text(item.location),
      updated_at: stamp,
    };
    const saved = await supabase.from("calendar_events").upsert(row, { onConflict: "user_id,id" });
    if (saved.error) result.failures.push({ kind: "events", index, error: saved.error.message });
    else if (existing) result.events.updated += 1;
    else {
      result.events.created += 1;
      events.push(row);
    }
  }

  for (const [index, raw] of checked.value.bills.entries()) {
    const item = raw as Record<string, unknown>;
    const existing = bills.find((row) => (item.id && row.id === item.id) || String(row.name).toLowerCase() === text(item.name).toLowerCase());
    const row = {
      id: existing?.id ?? (typeof item.id === "string" ? item.id : crypto.randomUUID()),
      user_id: userId,
      name: text(item.name),
      amount: money(item.amount) ?? 0,
      amount_varies: Boolean(item.amount_varies),
      due_date: String(item.due_date),
      repeat: text(item.repeat) || "monthly",
      autopay: Boolean(item.autopay),
      paid_dates: Array.isArray(item.paid_dates) ? item.paid_dates : existing?.paid_dates ?? [],
      updated_at: stamp,
    };
    const saved = await supabase.from("bills").upsert(row, { onConflict: "user_id,id" });
    if (saved.error) result.failures.push({ kind: "bills", index, error: saved.error.message });
    else if (existing) result.bills.updated += 1;
    else {
      result.bills.created += 1;
      bills.push(row);
    }
  }

  for (const [index, raw] of checked.value.debts.entries()) {
    const item = raw as Record<string, unknown>;
    const existing = debts.find((row) => (item.id && row.id === item.id) || String(row.creditor).toLowerCase() === text(item.creditor).toLowerCase());
    const current = money(item.current_balance) ?? 0;
    const row = {
      id: existing?.id ?? (typeof item.id === "string" ? item.id : crypto.randomUUID()),
      user_id: userId,
      creditor: text(item.creditor),
      starting_balance: money(item.starting_balance) ?? existing?.starting_balance ?? current,
      current_balance: current,
      apr: item.apr == null ? existing?.apr ?? null : money(item.apr),
      minimum_payment: money(item.minimum_payment) ?? existing?.minimum_payment ?? 0,
      due_day: Number(item.due_day ?? existing?.due_day ?? 1),
      updated_at: stamp,
    };
    const saved = await supabase.from("debts").upsert(row, { onConflict: "user_id,id" });
    if (saved.error) result.failures.push({ kind: "debts", index, error: saved.error.message });
    else if (existing) result.debts.updated += 1;
    else {
      result.debts.created += 1;
      debts.push(row);
    }
  }

  for (const [index, raw] of checked.value.notes.entries()) {
    const item = raw as Record<string, unknown>;
    const existing = notes.find((row) =>
      (item.id && row.id === item.id) ||
      (!item.id && row.kind === item.kind && String(row.body) === text(item.body)),
    );
    const row = {
      id: existing?.id ?? (typeof item.id === "string" ? item.id : crypto.randomUUID()),
      user_id: userId,
      kind: item.kind,
      body: text(item.body),
      created_at: existing?.created_at ?? stamp,
      updated_at: stamp,
    };
    const saved = await supabase.from("assistant_notes").upsert(row, { onConflict: "user_id,id" });
    if (saved.error) result.failures.push({ kind: "notes", index, error: saved.error.message });
    else if (existing) result.notes.updated += 1;
    else {
      result.notes.created += 1;
      notes.push(row);
    }
  }

  const appointments = await selectAll(supabase, "appointments", userId);
  for (const [index, raw] of checked.value.appointments.entries()) {
    const item = raw as Record<string, unknown>;
    const existing = appointments.find((row) => (item.id && row.id === item.id) || (String(row.title) === text(item.title) && String(row.date) === String(item.date)));
    const row = {
      id: existing?.id ?? (typeof item.id === "string" ? item.id : crypto.randomUUID()),
      user_id: userId,
      title: text(item.title),
      kind: text(item.kind) || "Personal",
      date: String(item.date),
      start: item.start ? String(item.start) : null,
      end: item.end ? String(item.end) : null,
      provider: text(item.provider),
      place: text(item.place),
      address: text(item.address),
      phone: text(item.phone),
      notes: text(item.notes),
      reminder_min: item.reminder_min == null ? null : Number(item.reminder_min),
      updated_at: stamp,
    };
    const saved = await supabase.from("appointments").upsert(row, { onConflict: "user_id,id" });
    if (saved.error) result.failures.push({ kind: "appointments", index, error: saved.error.message });
    else if (existing) result.appointments.updated += 1;
    else {
      result.appointments.created += 1;
      appointments.push(row);
    }
  }

  const routines = await selectAll(supabase, "routines", userId);
  for (const [index, raw] of checked.value.routines.entries()) {
    const item = raw as Record<string, unknown>;
    const existing = routines.find((row) => (item.id && row.id === item.id) || String(row.title).toLowerCase() === text(item.title).toLowerCase());
    const routineId = String(existing?.id ?? (typeof item.id === "string" ? item.id : crypto.randomUUID()));
    const row = {
      id: routineId,
      user_id: userId,
      title: text(item.title),
      area: item.area === "care" ? "care" : "home",
      cadence: item.cadence === "daily" ? "daily" : "weekly",
      weekdays: Array.isArray(item.weekdays) ? item.weekdays : [],
      notes: text(item.notes),
      updated_at: stamp,
    };
    const saved = await supabase.from("routines").upsert(row, { onConflict: "user_id,id" });
    if (saved.error) {
      result.failures.push({ kind: "routines", index, error: saved.error.message });
      continue;
    }
    if (existing) result.routines.updated += 1;
    else {
      result.routines.created += 1;
      routines.push(row);
    }
    const items = Array.isArray(item.items) ? item.items : [];
    const existingItems = await selectAll(supabase, "routine_items", userId);
    for (const [sort, title] of items.entries()) {
      const label = text(title);
      if (!label) continue;
      const prior = existingItems.find((row) => row.routine_id === routineId && String(row.title).toLowerCase() === label.toLowerCase());
      await supabase.from("routine_items").upsert({
        id: prior?.id ?? crypto.randomUUID(),
        user_id: userId,
        routine_id: routineId,
        title: label,
        sort,
        updated_at: stamp,
      }, { onConflict: "user_id,id" });
    }
  }

  const beauty = await selectAll(supabase, "beauty_items", userId);
  for (const [index, raw] of checked.value.beauty.entries()) {
    const item = raw as Record<string, unknown>;
    const existing = beauty.find((row) => (item.id && row.id === item.id) || String(row.name).toLowerCase() === text(item.name).toLowerCase());
    const row = {
      id: existing?.id ?? (typeof item.id === "string" ? item.id : crypto.randomUUID()),
      user_id: userId,
      name: text(item.name),
      last_done: item.last_done ? String(item.last_done) : null,
      interval_count: Number(item.interval_count ?? 1) || 1,
      interval_unit: ["days", "weeks", "months"].includes(String(item.interval_unit)) ? item.interval_unit : "weeks",
      cost: money(item.cost),
      provider: text(item.provider),
      notes: text(item.notes),
      updated_at: stamp,
    };
    const saved = await supabase.from("beauty_items").upsert(row, { onConflict: "user_id,id" });
    if (saved.error) result.failures.push({ kind: "beauty", index, error: saved.error.message });
    else if (existing) result.beauty.updated += 1;
    else {
      result.beauty.created += 1;
      beauty.push(row);
    }
  }

  const boards = await selectAll(supabase, "vision_boards", userId);
  for (const [index, raw] of checked.value.vision.entries()) {
    const item = raw as Record<string, unknown>;
    const year = Number(item.year ?? new Date().getUTCFullYear());
    let board = boards.find((row) => Number(row.year) === year);
    if (!board) {
      board = { id: crypto.randomUUID(), user_id: userId, year, title: `${year} vision`, updated_at: stamp };
      const savedBoard = await supabase.from("vision_boards").upsert(board, { onConflict: "user_id,id" });
      if (savedBoard.error) {
        result.failures.push({ kind: "vision", index, error: savedBoard.error.message });
        continue;
      }
      boards.push(board);
    }
    const bodyText = text(item.body) || text(item.title);
    const existingItems = await selectAll(supabase, "vision_items", userId);
    const existing = existingItems.find((row) => (item.id && row.id === item.id) || (row.board_id === board?.id && String(row.body) === bodyText));
    const row = {
      id: existing?.id ?? (typeof item.id === "string" ? item.id : crypto.randomUUID()),
      user_id: userId,
      board_id: board.id,
      kind: text(item.kind) || "statement",
      body: bodyText,
      image_url: text(item.image_url),
      goal_id: item.goal_id ?? null,
      milestone_id: item.milestone_id ?? null,
      updated_at: stamp,
    };
    const saved = await supabase.from("vision_items").upsert(row, { onConflict: "user_id,id" });
    if (saved.error) result.failures.push({ kind: "vision", index, error: saved.error.message });
    else if (existing) result.vision.updated += 1;
    else result.vision.created += 1;
  }

  const dumps = await selectAll(supabase, "brain_dump", userId);
  for (const [index, raw] of checked.value.brain_dump.entries()) {
    const item = raw as Record<string, unknown>;
    const existing = dumps.find((row) => (item.id && row.id === item.id) || (!item.id && String(row.body) === text(item.body)));
    const row = {
      id: existing?.id ?? (typeof item.id === "string" ? item.id : crypto.randomUUID()),
      user_id: userId,
      body: text(item.body),
      done: Boolean(item.done),
      created_at: existing?.created_at ?? stamp,
      updated_at: stamp,
    };
    const saved = await supabase.from("brain_dump").upsert(row, { onConflict: "user_id,id" });
    if (saved.error) result.failures.push({ kind: "brain_dump", index, error: saved.error.message });
    else if (existing) result.brain_dump.updated += 1;
    else {
      result.brain_dump.created += 1;
      dumps.push(row);
    }
  }

  result.ok = result.failures.length === 0;
  return result;
}
