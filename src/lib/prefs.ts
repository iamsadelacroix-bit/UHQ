import type { CheckinField, CustomHub, DesignSettings, Habit, HabitLog, HubLook, LifeData, PageLayout, PageSection, Prefs, RoutineTemplate, Shortcut } from "./types";

export const DEFAULT_TABS = ["today", "planner", "wellness", "money", "hubs"];

export const TODAY_CARDS = [
  "briefing",
  "money",
  "schedule",
  "appointments",
  "priorities",
  "care",
  "habits",
  "shortcuts",
  "beauty",
  "bills",
  "checkin",
  "email",
  "goals",
  "headsup",
] as const;

export const HUB_DEFAULTS: Record<string, HubLook> = {
  today: { name: "Today", icon: "sun", image: "" },
  planner: { name: "Planner", icon: "calendar", image: "" },
  misc: { name: "Misc", icon: "sparkles", image: "" },
  wellness: { name: "Wellness", icon: "heart", image: "" },
  money: { name: "Money", icon: "wallet", image: "" },
  home: { name: "Home & Life", icon: "home", image: "" },
  appointments: { name: "Appointments", icon: "clock", image: "" },
  beauty: { name: "Beauty", icon: "flower", image: "" },
  vision: { name: "Vision", icon: "star", image: "" },
  coach: { name: "Coach", icon: "message", image: "" },
  design: { name: "Design Studio", icon: "palette", image: "" },
  insights: { name: "Insights", icon: "chart", image: "" },
  tasks: { name: "Tasks", icon: "list", image: "" },
  briefings: { name: "Briefings", icon: "sunrise", image: "" },
  inbox: { name: "Inbox", icon: "mail", image: "" },
  career: { name: "Career", icon: "briefcase", image: "" },
  documents: { name: "Documents", icon: "file", image: "" },
  settings: { name: "Settings", icon: "settings", image: "" },
  more: { name: "Hubs", icon: "grid", image: "" },
  hubs: { name: "Hubs", icon: "grid", image: "" },
};

export const PAGE_SECTIONS: Record<string, { title: string; sections: { id: string; title: string }[] }> = {
  today: {
    title: "Today",
    sections: [
      { id: "briefing", title: "Briefing" },
      { id: "money", title: "Safe to spend" },
      { id: "checkin", title: "Check-in" },
      { id: "appointments", title: "Appointments" },
      { id: "care", title: "This week’s care" },
      { id: "habits", title: "Habits" },
      { id: "shortcuts", title: "Elsewhere" },
      { id: "headsup", title: "Heads up" },
      { id: "schedule", title: "Today’s schedule" },
      { id: "priorities", title: "Top 3 priorities" },
      { id: "beauty", title: "Due soon" },
      { id: "bills", title: "Bills in 3 days" },
      { id: "email", title: "Important email" },
      { id: "goals", title: "Goals" },
    ],
  },
  planner: { title: "Planner", sections: [{ id: "timeline", title: "Timeline" }, { id: "anytime", title: "Anytime" }, { id: "appointments", title: "Appointments" }] },
  "planner-week": { title: "Planner", sections: [{ id: "days", title: "This week" }, { id: "goals", title: "Weekly goals" }] },
  "planner-month": { title: "Month", sections: [{ id: "calendar", title: "Calendar" }, { id: "day", title: "Selected day" }] },
  "planner-quarter": { title: "Quarter", sections: [{ id: "goals", title: "Goals" }] },
  "planner-year": { title: "Year", sections: [{ id: "months", title: "Months" }] },
  appointments: { title: "Appointments", sections: [{ id: "upcoming", title: "Upcoming" }, { id: "past", title: "Earlier" }] },
  home: { title: "Home & Life", sections: [{ id: "today", title: "Due today" }, { id: "routines", title: "Routines" }, { id: "templates", title: "Templates" }] },
  wellness: { title: "Wellness", sections: [{ id: "care", title: "This week’s care" }, { id: "checkin", title: "Check-in" }] },
  "wellness-meals": { title: "Meals & water", sections: [{ id: "water", title: "Water" }, { id: "meals", title: "Meals" }, { id: "log", title: "Today’s meals" }] },
  "wellness-history": { title: "History", sections: [{ id: "charts", title: "Charts" }, { id: "calendar", title: "Check-in calendar" }, { id: "list", title: "History" }] },
  beauty: { title: "Beauty", sections: [{ id: "due", title: "Due soon" }, { id: "items", title: "Schedule" }] },
  vision: { title: "Vision", sections: [{ id: "board", title: "Vision board" }, { id: "links", title: "Goals and milestones" }, { id: "statements", title: "Statements" }] },
  misc: { title: "Misc", sections: [{ id: "capture", title: "Quick capture" }, { id: "open", title: "To review" }, { id: "done", title: "Done" }] },
  coach: { title: "Coach", sections: [{ id: "headsup", title: "Heads up" }, { id: "chat", title: "Chat" }, { id: "prompts", title: "Guided prompts" }] },
  money: { title: "Money", sections: [{ id: "spend", title: "Safe to spend" }, { id: "budget", title: "Weekly budget" }, { id: "accounts", title: "Accounts" }, { id: "upcoming", title: "Upcoming bills" }] },
  "money-budget": { title: "Budget", sections: [{ id: "lines", title: "Budget lines" }, { id: "categories", title: "Categories" }] },
  "money-bills": { title: "Bills", sections: [{ id: "bills", title: "Bills" }, { id: "subscriptions", title: "Subscriptions" }] },
  "money-savings": { title: "Savings", sections: [{ id: "goals", title: "Savings goals" }] },
  "money-debt": { title: "Debt", sections: [{ id: "debts", title: "Debts" }] },
  "money-transactions": { title: "Transactions", sections: [{ id: "import", title: "Import" }, { id: "list", title: "Transactions" }] },
  "money-alerts": { title: "Alerts", sections: [{ id: "alerts", title: "Alerts" }] },
  insights: { title: "Insights", sections: [{ id: "chart", title: "Side by side" }, { id: "coverage", title: "Coverage" }, { id: "questions", title: "Chosen questions" }] },
  tasks: { title: "Tasks", sections: [{ id: "main", title: "Tasks" }] },
  briefings: { title: "Briefings", sections: [{ id: "main", title: "Briefings" }] },
  inbox: { title: "Inbox", sections: [{ id: "main", title: "Mail" }] },
  career: { title: "Career", sections: [{ id: "main", title: "Career" }] },
  documents: { title: "Documents", sections: [{ id: "main", title: "Files" }] },
  settings: { title: "Settings", sections: [{ id: "main", title: "Settings" }] },
  design: { title: "Design Studio", sections: [{ id: "preview", title: "Live preview" }, { id: "studio", title: "Studio" }] },
  more: { title: "More", sections: [{ id: "main", title: "Hubs" }] },
};

export function defaultDesign(): DesignSettings {
  return {
    colors: {
      primary: "#2c616d",
      secondary: "#33664c",
      accent: "#316865",
      background: "#f4f3f0",
      text: "#202112",
      surface: "#fffcf8",
    },
    font: "classic",
    radius: 24,
    card: "tinted",
    density: "comfortable",
    background: "wash",
    cover: "",
    todayCards: [...TODAY_CARDS],
    hiddenToday: [],
    look: "atelier",
  };
}

function theme(name: string, colors: DesignSettings["colors"], extra: Partial<DesignSettings> = {}): { name: string; design: DesignSettings } {
  return { name, design: { ...defaultDesign(), look: "custom", colors, ...extra } };
}

export function starterThemes(): { name: string; design: DesignSettings }[] {
  return [
    { name: "Atelier Tiffany", design: defaultDesign() },
    {
      name: "Velvet Midnight",
      design: {
        ...defaultDesign(),
        look: "midnight",
        colors: { primary: "#81D8D0", secondary: "#74C69D", accent: "#7AB8F5", background: "#0E0D0B", text: "#F4F3EE", surface: "#1A1815" },
        font: "soft",
        radius: 18,
      },
    },
    {
      name: "Cool Girl Scrapbook",
      design: {
        ...defaultDesign(),
        look: "stickers",
        colors: { primary: "#1E5F6B", secondary: "#5DC08C", accent: "#F26B7A", background: "#FBF6EC", text: "#1D1A16", surface: "#FFFFFF" },
        font: "soft",
        radius: 18,
      },
    },
    { name: "Harbor morning", design: { ...defaultDesign(), look: "custom" } },
    theme("Baby blue", { primary: "#4f8fb8", secondary: "#7aa7c7", accent: "#6aa3c4", background: "#eef6fb", text: "#1c3344", surface: "#fbfdff" }, { font: "soft", radius: 28, card: "soft", background: "wash" }),
    theme("Blush pink", { primary: "#c46b86", secondary: "#d4899c", accent: "#c9849a", background: "#fbf3f5", text: "#3a2430", surface: "#fffafb" }, { font: "soft", radius: 28, card: "soft", background: "tint" }),
    theme("Lavender", { primary: "#7a6aa8", secondary: "#9a88c4", accent: "#8b7bb8", background: "#f5f2fb", text: "#2c2640", surface: "#fdfcff" }, { font: "soft", radius: 26, card: "tinted", background: "wash" }),
    theme("Warm linen", { primary: "#8a6244", secondary: "#a67c58", accent: "#b08968", background: "#f7f1e8", text: "#2c241c", surface: "#fffaf4" }, { font: "classic", radius: 22, card: "soft", background: "plain" }),
    theme("Tiffany play", { primary: "#0abab5", secondary: "#ff7aa2", accent: "#ffc94a", background: "#e7fbf8", text: "#163532", surface: "#ffffff" }, { font: "soft", radius: 30, card: "soft", background: "wash" }),
    {
      name: "Sage studio",
      design: {
        ...defaultDesign(),
        colors: { primary: "#33664c", secondary: "#2c616d", accent: "#418b87", background: "#f3f6f2", text: "#1c241c", surface: "#fbfdfb" },
        font: "soft",
        radius: 28,
        card: "soft",
        background: "tint",
        look: "custom",
      },
    },
    {
      name: "Quiet ink",
      design: {
        ...defaultDesign(),
        look: "custom",
        colors: { primary: "#1e4148", secondary: "#224432", accent: "#214544", background: "#f7f6f3", text: "#1a1a14", surface: "#ffffff" },
        font: "editorial",
        radius: 18,
        card: "outline",
        density: "compact",
        background: "plain",
      },
    },
  ];
}

function defaultFields(): CheckinField[] {
  return [
    { id: "mood", label: "Mood", kind: "scale", enabled: true, goal: null, builtin: true },
    { id: "energy", label: "Energy", kind: "scale", enabled: true, goal: null, builtin: true },
    { id: "sleep", label: "Sleep hours", kind: "number", enabled: true, goal: 8, builtin: true },
    { id: "water", label: "Water", kind: "number", enabled: true, goal: 8, builtin: true },
    { id: "exercise", label: "Exercise minutes", kind: "number", enabled: true, goal: 20, builtin: true },
    { id: "note", label: "Note", kind: "text", enabled: true, goal: null, builtin: true },
  ];
}

function defaultTemplates(): RoutineTemplate[] {
  return [
    { id: "tpl-sunday", title: "Sunday house reset", area: "home", cadence: "weekly", weekdays: [0], items: ["Clear the sink", "Plan the week", "Restock basics"] },
    { id: "tpl-laundry", title: "Weekly laundry", area: "home", cadence: "weekly", weekdays: [3], items: ["Wash", "Dry", "Put away"] },
    { id: "tpl-tidy", title: "Daily room tidy", area: "home", cadence: "daily", weekdays: [], items: ["Make the bed", "Clear one surface", "Put dishes away"] },
    { id: "tpl-body", title: "Sunday body reset", area: "care", cadence: "weekly", weekdays: [0], items: ["Stretch", "Moisturize", "Lay out clothes"] },
  ];
}

export function defaultPrefs(): Prefs {
  return {
    design: defaultDesign(),
    hubs: { ...HUB_DEFAULTS },
    tabs: [...DEFAULT_TABS],
    hiddenTabs: [],
    appointmentTypes: ["Medical", "Beauty", "Work", "Personal", "Other"],
    checkinFields: defaultFields(),
    trackerGoals: { sleep: 8, exercise: 20, water: 8 },
    routineTemplates: defaultTemplates(),
    pages: {},
    coach: {
      schedule: true,
      tasks: true,
      goals: true,
      money: false,
      health: false,
      email: false,
      externalUrl: "",
      keySaved: false,
      acknowledged: false,
      aiConsent: false,
      captureConsent: false,
    },
    habits: [],
    habitLogs: [],
    shortcuts: [],
    customHubs: [],
    timezone: "",
    analyticsOptOut: false,
    welcomeTourSeen: false,
  };
}

export function mergePrefs(saved: Partial<Prefs> | null | undefined): Prefs {
  const base = defaultPrefs();
  if (!saved || typeof saved !== "object") return base;
  return {
    ...base,
    ...saved,
    design: { ...base.design, ...(saved.design ?? {}), colors: { ...base.design.colors, ...(saved.design?.colors ?? {}) }, look: saved.design?.look ?? base.design.look },
    hubs: { ...base.hubs, ...(saved.hubs ?? {}) },
    tabs: saved.tabs?.length ? saved.tabs.map((tab) => tab === "more" ? "hubs" : tab) : base.tabs,
    hiddenTabs: saved.hiddenTabs ?? base.hiddenTabs,
    appointmentTypes: saved.appointmentTypes?.length ? saved.appointmentTypes : base.appointmentTypes,
    checkinFields: saved.checkinFields?.length ? saved.checkinFields : base.checkinFields,
    trackerGoals: { ...base.trackerGoals, ...(saved.trackerGoals ?? {}) },
    routineTemplates: saved.routineTemplates?.length ? saved.routineTemplates : base.routineTemplates,
    pages: saved.pages ?? {},
    coach: { ...base.coach, ...(saved.coach ?? {}) },
    habits: Array.isArray(saved.habits) ? saved.habits : base.habits,
    habitLogs: Array.isArray(saved.habitLogs) ? saved.habitLogs : base.habitLogs,
    shortcuts: Array.isArray(saved.shortcuts) ? saved.shortcuts : base.shortcuts,
    customHubs: Array.isArray(saved.customHubs) ? saved.customHubs : base.customHubs,
    timezone: typeof saved.timezone === "string" ? saved.timezone : base.timezone,
    analyticsOptOut: saved.analyticsOptOut === true,
    welcomeTourSeen: saved.welcomeTourSeen === true,
  };
}

export function hubHref(id: string): string {
  const builtIn: Record<string, string> = {
    today: "/today",
    planner: "/planner",
    misc: "/misc",
    wellness: "/wellness",
    more: "/more",
    hubs: "/more",
    money: "/money",
    home: "/home",
    appointments: "/appointments",
    beauty: "/beauty",
    vision: "/vision",
    coach: "/coach",
    design: "/design",
    insights: "/insights",
    tasks: "/tasks",
    briefings: "/briefings",
    inbox: "/inbox",
    career: "/career",
    documents: "/documents",
    settings: "/settings",
  };
  return builtIn[id] ?? `/hub/${id}`;
}

export type { CustomHub, Habit, HabitLog, Shortcut };

export function blankSection(kind: PageSection["kind"], title: string): PageSection {
  return {
    id: `custom-${Math.random().toString(36).slice(2, 10)}`,
    kind,
    title,
    hidden: false,
    items: [],
    tracker: { value: 0, goal: 1, unit: "" },
    note: "",
    links: [],
  };
}

export function layoutFor(prefs: Prefs, pageId: string): PageLayout {
  const catalog = PAGE_SECTIONS[pageId] ?? { title: pageId, sections: [] };
  const saved = prefs.pages[pageId];
  const defaults: PageSection[] = catalog.sections.map((section) => ({
    ...blankSection("builtin", section.title),
    id: section.id,
  }));
  if (!saved) return { title: catalog.title, sections: defaults };
  const known = new Map(defaults.map((section) => [section.id, section]));
  const sections: PageSection[] = [];
  for (const section of saved.sections ?? []) {
    const fallback = known.get(section.id);
    sections.push({
      ...blankSection(section.kind ?? "builtin", section.title || fallback?.title || "Section"),
      ...section,
      title: section.title || fallback?.title || "Section",
      items: section.items ?? [],
      tracker: section.tracker ?? { value: 0, goal: 1, unit: "" },
      links: section.links ?? [],
    });
    known.delete(section.id);
  }
  for (const leftover of known.values()) sections.push(leftover);
  return { title: saved.title || catalog.title, sections };
}

export function hubName(data: LifeData, id: string): string {
  return data.settings.prefs.hubs[id]?.name || HUB_DEFAULTS[id]?.name || id;
}
