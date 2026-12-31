export const ARRAY_TABLES = [
  "tasks", "priorities", "calendar_events", "goals", "milestones", "home_notes", "briefings",
  "email_cache", "vip_senders", "importance_rules", "reply_drafts", "reply_templates", "accounts",
  "transactions", "imports", "category_rules", "budgets", "bills", "subscriptions", "savings_goals",
  "savings_entries", "debts", "debt_payments", "alerts", "checkins", "meals", "meal_favorites",
  "water_logs", "insight_questions", "insight_results", "career_goals", "applications", "credentials",
  "career_contacts",   "documents", "connections", "edit_history", "assistant_notes",
  "appointments", "routines", "routine_items", "routine_checks", "beauty_items",
  "vision_boards", "vision_items", "brain_dump", "coach_messages", "design_themes", "stickers",
] as const;

export type ArrayTable = (typeof ARRAY_TABLES)[number];

export const PAGE_SIZE = 500;
