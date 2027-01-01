export type ThemeName = "light" | "dark";
export type LookId = "atelier" | "midnight" | "stickers" | "custom";
export type WeekStart = "monday" | "sunday";
export type HubTag = "home" | "work" | "personal" | "career";
export type GoalHorizon = "quarter" | "year";
export type BriefingType = "morning" | "afternoon" | "sunday";
export type ApplicationStatus = "saved" | "applied" | "interview" | "offer" | "closed";
export type MealType = "breakfast" | "lunch" | "dinner" | "snack";
export type AccountType = "checking" | "savings" | "credit" | "cash" | "other";
export type TxSource = "csv" | "manual" | "import_api" | "plaid";
export type ConnectionProvider = "gmail" | "google_calendar" | "ical" | "csv" | "plaid" | "assistant";

export interface Settings {
  id: string;
  display_name: string;
  week_start: WeekStart;
  theme: ThemeName;
  setup_completed: boolean;
  setup_step: number;
  water_goal: number;
  water_unit: "glasses" | "oz";
  buffer: number;
  hide_amounts: boolean;
  install_hint_dismissed: boolean;
  morning_time: string;
  afternoon_time: string;
  sunday_time: string;
  checkin_reminder: string;
  notifications_enabled: boolean;
  payday_weekday: number | null;
  payday_cadence: "weekly" | "biweekly" | "semimonthly" | "monthly" | null;
  payday_anchor: string | null;
  expected_pay: number | null;
  planned_savings: number;
  ical_url: string;
  briefing_sections: string[];
  dismissed_alerts: string[];
  prefs: Prefs;
  updated_at: string;
}

export interface Task {
  id: string;
  title: string;
  notes: string;
  date: string | null;
  start: string | null;
  end: string | null;
  priority_rank: number | null;
  done: boolean;
  hub_tag: HubTag | null;
  repeat_rule: "none" | "daily" | "weekly" | "monthly";
  due_date: string | null;
  completed_at: string | null;
  updated_at: string;
}

export interface PriorityDay {
  id: string;
  date: string;
  task_ids: string[];
  updated_at: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  start: string | null;
  end: string | null;
  source: "manual" | "ics" | "ical" | "google";
  external_id: string | null;
  location: string;
  updated_at: string;
}

export interface Goal {
  id: string;
  title: string;
  horizon: GoalHorizon;
  start: string;
  end: string;
  progress_mode: "percent" | "milestones" | "value";
  progress_value: number;
  target_value: number;
  pinned: boolean;
  icon: string;
  next_step: string;
  target_date: string | null;
  updated_at: string;
}

export interface Milestone {
  id: string;
  goal_id: string;
  title: string;
  due: string | null;
  done: boolean;
  updated_at: string;
}

export interface HomeNote {
  id: string;
  title: string;
  body: string;
  updated_at: string;
}

export interface Briefing {
  id: string;
  type: BriefingType;
  date: string;
  generated_text: string;
  read_at: string | null;
  updated_at: string;
}

export interface EmailItem {
  id: string;
  sender: string;
  sender_email: string;
  subject: string;
  snippet: string;
  body: string;
  date: string;
  important: boolean;
  handled: boolean;
  starred: boolean;
  attachments: string[];
  updated_at: string;
}

export interface VipSender {
  id: string;
  email: string;
  name: string;
  updated_at: string;
}

export interface ImportanceRule {
  id: string;
  keyword: string;
  updated_at: string;
}

export interface ReplyDraft {
  id: string;
  email_id: string;
  to: string;
  subject: string;
  body: string;
  status: "draft" | "sent" | "failed";
  send_id: string;
  sent_at: string | null;
  updated_at: string;
}

export interface ReplyTemplate {
  id: string;
  title: string;
  body: string;
  updated_at: string;
}

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  balance: number;
  as_of: string;
  institution: string;
  plaid_item_id: string | null;
  plaid_account_id: string | null;
  updated_at: string;
}

export interface Transaction {
  id: string;
  account_id: string | null;
  date: string;
  description: string;
  amount: number;
  category: string;
  pending: boolean;
  source: TxSource;
  import_hash: string;
  plaid_transaction_id: string | null;
  updated_at: string;
}

export interface ImportRecord {
  id: string;
  file_name: string;
  imported_at: string;
  rows_added: number;
  rows_skipped: number;
  updated_at: string;
}

export interface CategoryRule {
  id: string;
  pattern: string;
  category: string;
  updated_at: string;
}

export interface BudgetLine {
  id: string;
  period_start: string;
  period_end: string;
  category: string;
  amount: number;
  updated_at: string;
}

export interface Bill {
  id: string;
  name: string;
  amount: number;
  amount_varies: boolean;
  due_date: string;
  repeat: "none" | "weekly" | "monthly" | "yearly";
  autopay: boolean;
  paid_dates: string[];
  updated_at: string;
}

export interface Subscription {
  id: string;
  name: string;
  amount: number;
  cycle: "weekly" | "monthly" | "yearly";
  last_charge: string | null;
  updated_at: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  target: number;
  saved: number;
  target_date: string | null;
  updated_at: string;
}

export interface SavingsEntry {
  id: string;
  goal_id: string;
  amount: number;
  date: string;
  note: string;
  updated_at: string;
}

export interface Debt {
  id: string;
  creditor: string;
  starting_balance: number;
  current_balance: number;
  apr: number | null;
  minimum_payment: number;
  due_day: number;
  updated_at: string;
}

export interface DebtPayment {
  id: string;
  debt_id: string;
  amount: number;
  date: string;
  updated_at: string;
}

export interface AlertItem {
  id: string;
  type: string;
  message: string;
  related_id: string | null;
  created_at: string;
  dismissed_at: string | null;
  updated_at: string;
}

export interface AlertRules {
  id: string;
  checking_floor: number;
  purchase_over: number;
  bill_days: number;
  updated_at: string;
}

export interface Checkin {
  id: string;
  date: string;
  mood: number;
  energy: number;
  sleep_hours: number;
  water: number;
  exercise_min: number;
  note: string;
  extras: Record<string, string | number>;
  updated_at: string;
}

export interface Meal {
  id: string;
  date: string;
  time: string;
  type: MealType;
  description: string;
  favorite_id: string | null;
  updated_at: string;
}

export interface MealFavorite {
  id: string;
  type: MealType;
  description: string;
  updated_at: string;
}

export interface WaterLog {
  id: string;
  date: string;
  time: string;
  amount: number;
  updated_at: string;
}

export interface InsightQuestion {
  id: string;
  question: string;
  updated_at: string;
}

export interface InsightResult {
  id: string;
  question: string;
  result: string;
  days_used: number;
  computed_at: string;
  updated_at: string;
}

export interface CareerGoal {
  id: string;
  title: string;
  notes: string;
  target_date: string | null;
  updated_at: string;
}

export interface Application {
  id: string;
  organization: string;
  role: string;
  status: ApplicationStatus;
  applied_on: string | null;
  follow_up: string | null;
  contact: string;
  notes: string;
  updated_at: string;
}

export interface Credential {
  id: string;
  name: string;
  issued: string | null;
  expires: string | null;
  updated_at: string;
}

export interface CareerContact {
  id: string;
  name: string;
  organization: string;
  email: string;
  notes: string;
  updated_at: string;
}

export interface DocumentItem {
  id: string;
  name: string;
  folder: "ids" | "work" | "school" | "health" | "finance" | "other";
  file_path: string;
  mime: string;
  size: number;
  expiry: string | null;
  notes: string;
  uploaded_at: string;
  data_url?: string;
  updated_at: string;
}

export interface Connection {
  id: string;
  provider: ConnectionProvider;
  status: "disconnected" | "connected" | "error";
  last_sync: string | null;
  detail: string;
  updated_at: string;
}

export interface EditHistory {
  id: string;
  table_name: string;
  record_id: string;
  snapshot: unknown;
  saved_at: string;
}

export interface AssistantNote {
  id: string;
  kind: "briefing" | "insight";
  body: string;
  created_at: string;
  updated_at: string;
}

export type SectionKind = "builtin" | "checklist" | "tracker" | "note" | "list" | "links";
export type CheckinFieldKind = "scale" | "number" | "text";
export type DesignFont = "classic" | "soft" | "editorial" | "clean";
export type CardStyle = "soft" | "outline" | "tinted";
export type Density = "compact" | "comfortable";
export type BackgroundStyle = "wash" | "plain" | "tint";
export type BeautyUnit = "days" | "weeks" | "months";

export interface PageSection {
  id: string;
  kind: SectionKind;
  title: string;
  hidden: boolean;
  items: { id: string; text: string; done: boolean }[];
  tracker: { value: number; goal: number; unit: string };
  note: string;
  links: { id: string; label: string; url: string }[];
}

export interface PageLayout {
  title: string;
  sections: PageSection[];
}

export interface CheckinField {
  id: string;
  label: string;
  kind: CheckinFieldKind;
  enabled: boolean;
  goal: number | null;
  builtin: boolean;
}

export interface RoutineTemplate {
  id: string;
  title: string;
  area: "home" | "care";
  cadence: "daily" | "weekly";
  weekdays: number[];
  items: string[];
}

export interface HubLook {
  name: string;
  icon: string;
  image: string;
  color?: string;
}

export interface Habit {
  id: string;
  name: string;
  icon: string;
  color: string;
  goal: number;
  period: "day" | "week";
  unit: string;
}

export interface HabitLog {
  id: string;
  habit_id: string;
  date: string;
  value: number;
  updated_at: string;
}

export interface Shortcut {
  id: string;
  label: string;
  url: string;
  icon: string;
  color: string;
  note: string;
  updated_at: string;
}

export interface CustomHub {
  id: string;
  name: string;
  icon: string;
  color: string;
}

export interface DesignSettings {
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    text: string;
    surface: string;
  };
  font: DesignFont;
  radius: number;
  card: CardStyle;
  density: Density;
  background: BackgroundStyle;
  cover: string;
  todayCards: string[];
  hiddenToday: string[];
  look: LookId;
}

export interface CoachPrefs {
  schedule: boolean;
  tasks: boolean;
  goals: boolean;
  money: boolean;
  health: boolean;
  email: boolean;
  externalUrl: string;
  keySaved: boolean;
  acknowledged: boolean;
  aiConsent: boolean;
  captureConsent: boolean;
  /** Asked for separately, because a photo is more than words. */
  photoConsent?: boolean;
  visionConsent?: boolean;
}

export interface CalendarLink {
  url: string;
  name: string;
  /** How many plans from today on it held last time, and the first of them. */
  coming?: number;
  next?: { title: string; date: string; start: string | null };
}

export interface Prefs {
  design: DesignSettings;
  hubs: Record<string, HubLook>;
  tabs: string[];
  hiddenTabs: string[];
  appointmentTypes: string[];
  checkinFields: CheckinField[];
  trackerGoals: { sleep: number; exercise: number; water: number };
  routineTemplates: RoutineTemplate[];
  pages: Record<string, PageLayout>;
  coach: CoachPrefs;
  habits: Habit[];
  habitLogs: HabitLog[];
  shortcuts: Shortcut[];
  customHubs: CustomHub[];
  timezone: string;
  analyticsOptOut: boolean;
  welcomeTourSeen: boolean;
  /** Which routines are the body and house resets; "none" when the person removed one. */
  resets?: { care?: string; home?: string };
  /** The vision picture or statement shown at the bottom of Today. */
  visionPin?: string;
  /** Calendars that are followed by link. */
  calendars?: CalendarLink[];
  /** The two days of the month for people paid twice a month. 31 means the last day. */
  paydayDays?: [number, number];
  /** Set once the person picks how much to keep back, so an old built-in amount is never counted. */
  keepBackSet?: boolean;
  /** Setup cards the person put away. */
  hiddenCards?: string[];
  /** Calendar plans and appointments that were checked off, or marked as not happening. Tasks keep their own tick. */
  planMarks?: PlanMark[];
  /** Which routines start and end the day. */
  dayRoutines?: { morning?: string; night?: string };
}

export interface PlanMark {
  /** The plan it belongs to: the calendar's own id when there is one, so it survives a calendar update. */
  key: string;
  /** The day it was checked off for. A plan that moves to another day starts open again. */
  date: string;
  missed?: boolean;
}

export interface Appointment {
  id: string;
  title: string;
  kind: string;
  date: string;
  start: string | null;
  end: string | null;
  provider: string;
  place: string;
  address: string;
  phone: string;
  notes: string;
  reminder_min: number | null;
  updated_at: string;
}

export interface Routine {
  id: string;
  title: string;
  area: "home" | "care";
  cadence: "daily" | "weekly";
  weekdays: number[];
  notes: string;
  updated_at: string;
}

export interface RoutineItem {
  id: string;
  routine_id: string;
  title: string;
  sort: number;
  updated_at: string;
}

export interface RoutineCheck {
  id: string;
  routine_id: string;
  item_id: string;
  period: string;
  done: boolean;
  updated_at: string;
}

export interface BeautyItem {
  id: string;
  name: string;
  last_done: string | null;
  interval_count: number;
  interval_unit: BeautyUnit;
  cost: number | null;
  provider: string;
  notes: string;
  updated_at: string;
}

export interface VisionBoard {
  id: string;
  year: number;
  title: string;
  updated_at: string;
}

export interface VisionItem {
  id: string;
  board_id: string;
  kind: "statement" | "image" | "goal" | "milestone";
  body: string;
  image_url: string;
  goal_id: string | null;
  milestone_id: string | null;
  updated_at: string;
}

export interface BrainDumpItem {
  id: string;
  body: string;
  done: boolean;
  created_at: string;
  updated_at: string;
}

export interface CoachMessage {
  id: string;
  role: "user" | "assistant";
  body: string;
  created_at: string;
  updated_at: string;
}

export interface Sticker {
  id: string;
  page_id: string;
  kind: string;
  image: string;
  x: number;
  y: number;
  size: number;
  rotation: number;
  updated_at: string;
}

export interface DesignTheme {
  id: string;
  name: string;
  payload: DesignSettings;
  updated_at: string;
}

export interface LifeData {
  settings: Settings;
  tasks: Task[];
  priorities: PriorityDay[];
  calendar_events: CalendarEvent[];
  goals: Goal[];
  milestones: Milestone[];
  home_notes: HomeNote[];
  briefings: Briefing[];
  email_cache: EmailItem[];
  vip_senders: VipSender[];
  importance_rules: ImportanceRule[];
  reply_drafts: ReplyDraft[];
  reply_templates: ReplyTemplate[];
  accounts: Account[];
  transactions: Transaction[];
  imports: ImportRecord[];
  categories: string[];
  category_rules: CategoryRule[];
  budgets: BudgetLine[];
  bills: Bill[];
  subscriptions: Subscription[];
  savings_goals: SavingsGoal[];
  savings_entries: SavingsEntry[];
  debts: Debt[];
  debt_payments: DebtPayment[];
  alerts: AlertItem[];
  alert_rules: AlertRules;
  checkins: Checkin[];
  meals: Meal[];
  meal_favorites: MealFavorite[];
  water_logs: WaterLog[];
  insight_questions: InsightQuestion[];
  insight_results: InsightResult[];
  career_goals: CareerGoal[];
  applications: Application[];
  credentials: Credential[];
  career_contacts: CareerContact[];
  documents: DocumentItem[];
  connections: Connection[];
  edit_history: EditHistory[];
  assistant_notes: AssistantNote[];
  appointments: Appointment[];
  routines: Routine[];
  routine_items: RoutineItem[];
  routine_checks: RoutineCheck[];
  beauty_items: BeautyItem[];
  vision_boards: VisionBoard[];
  vision_items: VisionItem[];
  brain_dump: BrainDumpItem[];
  coach_messages: CoachMessage[];
  design_themes: DesignTheme[];
  stickers: Sticker[];
}

export const CATEGORIES = [
  "Groceries",
  "Dining",
  "Transport",
  "Bills",
  "Shopping",
  "Health",
  "Cash App/Zelle",
  "Income",
  "Transfer",
  "Other",
];
