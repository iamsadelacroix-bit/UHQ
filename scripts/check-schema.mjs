import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.LIFEHQ_DATABASE_URL ?? "postgresql://lifehq:lifehq@127.0.0.1:5432/lifehq_prod" });
const problems = [];

const expected = {
  settings: ["id", "display_name", "week_start", "theme", "setup_completed", "setup_step", "water_goal", "water_unit", "buffer", "hide_amounts", "install_hint_dismissed", "morning_time", "afternoon_time", "sunday_time", "checkin_reminder", "notifications_enabled", "payday_weekday", "payday_cadence", "payday_anchor", "expected_pay", "planned_savings", "ical_url", "briefing_sections", "dismissed_alerts", "categories", "alert_rules", "prefs", "updated_at"],
  tasks: ["id", "title", "notes", "date", "start", "end", "priority_rank", "done", "hub_tag", "repeat_rule", "due_date", "completed_at", "updated_at"],
  priorities: ["id", "date", "task_ids", "updated_at"],
  calendar_events: ["id", "title", "date", "start", "end", "source", "external_id", "location", "updated_at"],
  goals: ["id", "title", "horizon", "start", "end", "progress_mode", "progress_value", "target_value", "pinned", "icon", "next_step", "target_date", "updated_at"],
  milestones: ["id", "goal_id", "title", "due", "done", "updated_at"],
  home_notes: ["id", "title", "body", "updated_at"],
  briefings: ["id", "type", "date", "generated_text", "read_at", "updated_at"],
  email_cache: ["id", "sender", "sender_email", "subject", "snippet", "body", "date", "important", "handled", "starred", "attachments", "updated_at"],
  vip_senders: ["id", "email", "name", "updated_at"],
  importance_rules: ["id", "keyword", "updated_at"],
  reply_drafts: ["id", "email_id", "to", "subject", "body", "status", "send_id", "sent_at", "updated_at"],
  reply_templates: ["id", "title", "body", "updated_at"],
  accounts: ["id", "name", "type", "balance", "as_of", "institution", "plaid_item_id", "plaid_account_id", "updated_at"],
  transactions: ["id", "account_id", "date", "description", "amount", "category", "pending", "source", "import_hash", "plaid_transaction_id", "updated_at"],
  imports: ["id", "file_name", "imported_at", "rows_added", "rows_skipped", "updated_at"],
  category_rules: ["id", "pattern", "category", "updated_at"],
  budgets: ["id", "period_start", "period_end", "category", "amount", "updated_at"],
  bills: ["id", "name", "amount", "amount_varies", "due_date", "repeat", "autopay", "paid_dates", "updated_at"],
  subscriptions: ["id", "name", "amount", "cycle", "last_charge", "updated_at"],
  savings_goals: ["id", "name", "target", "saved", "target_date", "updated_at"],
  savings_entries: ["id", "goal_id", "amount", "date", "note", "updated_at"],
  debts: ["id", "creditor", "starting_balance", "current_balance", "apr", "minimum_payment", "due_day", "updated_at"],
  debt_payments: ["id", "debt_id", "amount", "date", "updated_at"],
  alerts: ["id", "type", "message", "related_id", "created_at", "dismissed_at", "updated_at"],
  checkins: ["id", "date", "mood", "energy", "sleep_hours", "water", "exercise_min", "note", "extras", "updated_at"],
  meals: ["id", "date", "time", "type", "description", "favorite_id", "updated_at"],
  meal_favorites: ["id", "type", "description", "updated_at"],
  water_logs: ["id", "date", "time", "amount", "updated_at"],
  insight_questions: ["id", "question", "updated_at"],
  insight_results: ["id", "question", "result", "days_used", "computed_at", "updated_at"],
  career_goals: ["id", "title", "notes", "target_date", "updated_at"],
  applications: ["id", "organization", "role", "status", "applied_on", "follow_up", "contact", "notes", "updated_at"],
  credentials: ["id", "name", "issued", "expires", "updated_at"],
  career_contacts: ["id", "name", "organization", "email", "notes", "updated_at"],
  documents: ["id", "name", "folder", "file_path", "mime", "size", "expiry", "notes", "uploaded_at", "updated_at"],
  connections: ["id", "provider", "status", "last_sync", "detail", "updated_at"],
  edit_history: ["id", "table_name", "record_id", "snapshot", "saved_at"],
  assistant_notes: ["id", "kind", "body", "created_at", "updated_at"],
  appointments: ["id", "title", "kind", "date", "start", "end", "provider", "place", "address", "phone", "notes", "reminder_min", "updated_at"],
  routines: ["id", "title", "area", "cadence", "weekdays", "notes", "updated_at"],
  routine_items: ["id", "routine_id", "title", "sort", "updated_at"],
  routine_checks: ["id", "routine_id", "item_id", "period", "done", "updated_at"],
  beauty_items: ["id", "name", "last_done", "interval_count", "interval_unit", "cost", "provider", "notes", "updated_at"],
  vision_boards: ["id", "year", "title", "updated_at"],
  vision_items: ["id", "board_id", "kind", "body", "image_url", "goal_id", "milestone_id", "updated_at"],
  brain_dump: ["id", "body", "done", "created_at", "updated_at"],
  coach_messages: ["id", "role", "body", "created_at", "updated_at"],
  design_themes: ["id", "name", "payload", "updated_at"],
  stickers: ["id", "page_id", "kind", "image", "x", "y", "size", "rotation", "updated_at"],
  lifehq_members: ["user_id", "email", "role", "status", "family_id", "password_reset_at", "password_reset_seen_at", "terms_version", "privacy_version", "consented_at", "analytics_consent", "welcomed_at"],
  coach_reports: ["id", "user_id", "message_id", "reason", "reply_excerpt", "created_at"],
  import_tokens: ["id", "user_id", "token_hash", "token_prefix", "revoked_at"],
};

const columns = await pool.query(`
  select table_name, column_name, data_type
  from information_schema.columns
  where table_schema = 'public'
`);
const byTable = new Map();
for (const row of columns.rows) {
  if (!byTable.has(row.table_name)) byTable.set(row.table_name, new Map());
  byTable.get(row.table_name).set(row.column_name, row.data_type);
}

const textish = new Set(["text", "character varying"]);
const numeric = new Set(["integer", "numeric", "smallint", "bigint"]);
const json = new Set(["jsonb", "json"]);
const bool = new Set(["boolean"]);

const kinds = {
  tasks: { title: "text", done: "boolean", priority_rank: "number" },
  transactions: { amount: "number", pending: "boolean" },
  priorities: { task_ids: "json" },
  bills: { paid_dates: "json", amount: "number", autopay: "boolean" },
  settings: { setup_completed: "boolean", water_goal: "number", briefing_sections: "json", categories: "json", alert_rules: "json" },
  documents: { size: "number" },
  edit_history: { snapshot: "json" },
};

function matches(dataType, kind) {
  if (kind === "text") return textish.has(dataType) || dataType.includes("timestamp");
  if (kind === "boolean") return bool.has(dataType);
  if (kind === "number") return numeric.has(dataType);
  if (kind === "json") return json.has(dataType);
  return true;
}

for (const [table, fields] of Object.entries(expected)) {
  const schema = byTable.get(table);
  if (!schema) {
    problems.push(`${table} is missing`);
    continue;
  }
  for (const field of fields) {
    if (!schema.has(field)) problems.push(`${table}.${field} is missing`);
  }
  for (const [field, kind] of Object.entries(kinds[table] ?? {})) {
    const dataType = schema.get(field);
    if (dataType && !matches(dataType, kind)) problems.push(`${table}.${field} is ${dataType}, expected ${kind}`);
  }
}

const fks = await pool.query(`
  select conname, pg_get_constraintdef(oid) as def
  from pg_constraint
  where conname in ('milestones_goal_fk', 'savings_entries_goal_fk', 'debt_payments_debt_fk')
`);
if (fks.rows.length !== 3) problems.push("expected three child foreign keys");
for (const row of fks.rows) {
  if (!String(row.def).includes("ON DELETE CASCADE")) problems.push(`${row.conname} does not cascade`);
}

await pool.end();
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("schema and foreign keys match the client");
