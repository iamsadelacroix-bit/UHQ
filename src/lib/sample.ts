import { addDays, todayISO, weekdayIndex } from "./dates";
import { emptyData } from "./empty";
import { importHash } from "./money";
import { nowIso, uid } from "./ids";
import type { LifeData } from "./types";

const VISION_TILES = [
  "/vision/vision-home.jpg",
  "/vision/vision-money.jpg",
  "/vision/vision-wellness.jpg",
  "/vision/vision-trip.jpg",
];

export function sampleData(today = todayISO()): LifeData {
  const data = emptyData();
  const stamp = nowIso();
  const checkingId = uid();
  const savingsId = uid();
  const taskShift = uid();
  const taskLaundry = uid();
  const taskWalk = uid();
  const taskPlants = uid();
  const goalSave = uid();
  const goalCareer = uid();
  const debtId = uid();
  const savingsGoalId = uid();
  const fridayOffset = (5 - new Date(`${today}T12:00:00Z`).getUTCDay() + 7) % 7;

  data.settings = {
    ...data.settings,
    display_name: "Alex",
    setup_completed: true,
    install_hint_dismissed: true,
    payday_weekday: 5,
    payday_cadence: "weekly",
    payday_anchor: addDays(today, fridayOffset || 7),
    expected_pay: 412,
    planned_savings: 40,
    buffer: 25,
    updated_at: stamp,
  };
  data.settings.prefs.coach.acknowledged = true;
  data.settings.prefs.coach.aiConsent = true;
  data.settings.prefs.welcomeTourSeen = true;
  data.settings.prefs.design.look = "atelier";
  const shower = uid();
  const stretch = uid();
  const vitamins = uid();
  data.settings.prefs.habits = [
    { id: shower, name: "Showers this week", icon: "droplet", color: "#4f8fb8", goal: 5, period: "week", unit: "showers" },
    { id: stretch, name: "Evening stretch", icon: "leaf", color: "#33664c", goal: 1, period: "day", unit: "time" },
    { id: vitamins, name: "Vitamins", icon: "sun", color: "#d0894a", goal: 1, period: "day", unit: "time" },
  ];
  data.settings.prefs.habitLogs = [
    { id: uid(), habit_id: shower, date: addDays(today, -2), value: 1, updated_at: stamp },
    { id: uid(), habit_id: shower, date: addDays(today, -1), value: 1, updated_at: stamp },
    { id: uid(), habit_id: stretch, date: addDays(today, -1), value: 1, updated_at: stamp },
    { id: uid(), habit_id: vitamins, date: addDays(today, -1), value: 1, updated_at: stamp },
    { id: uid(), habit_id: vitamins, date: today, value: 1, updated_at: stamp },
  ];
  data.settings.prefs.customHubs = [{ id: "hub-studio", name: "Studio", icon: "sparkles", color: "#7a6aa8" }];
  data.settings.prefs.hubs["hub-studio"] = { name: "Studio", icon: "sparkles", image: "", color: "#7a6aa8" };
  data.settings.prefs.shortcuts = [
    { id: uid(), label: "Bank", url: "https://examplebank.test", icon: "wallet", color: "#2c616d", note: "Checking last seen $286", updated_at: stamp },
    { id: uid(), label: "Calendar", url: "https://calendar.example.test", icon: "calendar", color: "#4f8fb8", note: "Work calendar lives here", updated_at: stamp },
    { id: uid(), label: "Notes", url: "https://notes.example.test", icon: "file", color: "#7a6aa8", note: "Long notes stay in the other app", updated_at: stamp },
  ];

  data.tasks = [
    { id: taskShift, title: "Clock in for the evening shift", notes: "Harbor Market", date: today, start: "16:00", end: "21:00", priority_rank: 1, done: false, hub_tag: "work", repeat_rule: "none", due_date: today, completed_at: null, updated_at: stamp },
    { id: taskLaundry, title: "Laundry", notes: "Wash the work shirts", date: today, start: null, end: null, priority_rank: 2, done: false, hub_tag: "home", repeat_rule: "weekly", due_date: today, completed_at: null, updated_at: stamp },
    { id: taskWalk, title: "Evening walk", notes: "River path if it is dry", date: today, start: "21:15", end: "21:40", priority_rank: 3, done: false, hub_tag: "personal", repeat_rule: "none", due_date: today, completed_at: null, updated_at: stamp },
    { id: taskPlants, title: "Water the plants", notes: "", date: today, start: null, end: null, priority_rank: null, done: false, hub_tag: "home", repeat_rule: "weekly", due_date: today, completed_at: null, updated_at: stamp },
    { id: uid(), title: "Renew library books", notes: "", date: addDays(today, 1), start: null, end: null, priority_rank: null, done: false, hub_tag: "personal", repeat_rule: "none", due_date: addDays(today, 1), completed_at: null, updated_at: stamp },
    { id: uid(), title: "Pack lunch for Thursday", notes: "", date: addDays(today, 1), start: "08:00", end: "08:20", priority_rank: null, done: false, hub_tag: "home", repeat_rule: "none", due_date: addDays(today, 1), completed_at: null, updated_at: stamp },
    { id: uid(), title: "Call the clinic", notes: "Confirm Friday cleaning", date: addDays(today, 2), start: "12:30", end: "12:45", priority_rank: null, done: false, hub_tag: "personal", repeat_rule: "none", due_date: addDays(today, 2), completed_at: null, updated_at: stamp },
    { id: uid(), title: "Grocery run", notes: "Oats, fruit, rice", date: addDays(today, 3), start: "11:00", end: "12:00", priority_rank: null, done: false, hub_tag: "home", repeat_rule: "none", due_date: addDays(today, 3), completed_at: null, updated_at: stamp },
    { id: uid(), title: "Certificate module 2", notes: "", date: addDays(today, 4), start: "19:00", end: "20:00", priority_rank: null, done: false, hub_tag: "career", repeat_rule: "none", due_date: addDays(today, 4), completed_at: null, updated_at: stamp },
    { id: uid(), title: "Sunday meal prep", notes: "", date: addDays(today, 4 + ((7 - weekdayIndex(today)) % 7 || 7)), start: null, end: null, priority_rank: null, done: false, hub_tag: "home", repeat_rule: "weekly", due_date: addDays(today, 4), completed_at: null, updated_at: stamp },
    { id: uid(), title: "Pay the phone bill", notes: "", date: addDays(today, 2), start: null, end: null, priority_rank: null, done: false, hub_tag: "personal", repeat_rule: "none", due_date: addDays(today, 2), completed_at: null, updated_at: stamp },
  ];
  data.tasks.find((task) => task.id === taskLaundry)!.done = true;
  data.tasks.find((task) => task.id === taskLaundry)!.completed_at = `${today}T08:20:00.000Z`;
  data.priorities = [{ id: uid(), date: today, task_ids: [taskLaundry, taskShift, taskWalk], updated_at: stamp }];
  data.calendar_events = [
    { id: uid(), title: "Dentist", date: today, start: "11:00", end: "12:00", source: "manual", external_id: null, location: "Neighborhood clinic", updated_at: stamp },
    { id: uid(), title: "Shift huddle", date: today, start: "15:45", end: "16:00", source: "manual", external_id: null, location: "Harbor Market", updated_at: stamp },
    { id: uid(), title: "Coffee with Jordan", date: addDays(today, 1), start: "15:00", end: "16:00", source: "manual", external_id: null, location: "Corner cafe", updated_at: stamp },
    { id: uid(), title: "Study block", date: addDays(today, 2), start: "19:00", end: "20:00", source: "ics", external_id: "ex-study", location: "", updated_at: stamp },
    { id: uid(), title: "Farmers market", date: addDays(today, 3), start: "09:30", end: "11:00", source: "manual", external_id: null, location: "Willow Square", updated_at: stamp },
    { id: uid(), title: "Evening shift", date: addDays(today, 4), start: "16:00", end: "21:00", source: "manual", external_id: null, location: "Harbor Market", updated_at: stamp },
    { id: uid(), title: "Library hold pickup", date: addDays(today, 5), start: "13:00", end: "13:20", source: "manual", external_id: null, location: "North Library", updated_at: stamp },
  ];
  data.goals = [
    { id: goalSave, title: "Emergency fund", horizon: "year", start: `${today.slice(0, 4)}-01-01`, end: `${today.slice(0, 4)}-12-31`, progress_mode: "value", progress_value: 180, target_value: 600, pinned: true, icon: "landmark", next_step: "Move $40 on Friday", target_date: `${today.slice(0, 4)}-12-15`, updated_at: stamp },
    { id: goalCareer, title: "Finish the certificate", horizon: "quarter", start: today, end: addDays(today, 80), progress_mode: "milestones", progress_value: 1, target_value: 3, pinned: true, icon: "graduation-cap", next_step: "Complete module 2", target_date: addDays(today, 60), updated_at: stamp },
  ];
  data.milestones = [
    { id: uid(), goal_id: goalCareer, title: "Module 1", due: addDays(today, -10), done: true, updated_at: stamp },
    { id: uid(), goal_id: goalCareer, title: "Module 2", due: addDays(today, 14), done: false, updated_at: stamp },
    { id: uid(), goal_id: goalCareer, title: "Final quiz", due: addDays(today, 50), done: false, updated_at: stamp },
  ];
  data.home_notes = [
    { id: uid(), title: "Supply list", body: "Dish soap, sponges, oat milk", updated_at: stamp },
    { id: uid(), title: "Plant notes", body: "Fern likes the east window. Water Sunday.", updated_at: stamp },
  ];
  data.email_cache = [
    { id: uid(), sender: "Neighborhood Bank", sender_email: "alerts@examplebank.test", subject: "Statement ready", snippet: "Your monthly statement is available.", body: "Hello Alex,\n\nYour statement is ready to view.\n\nNeighborhood Bank", date: today, important: true, handled: false, starred: true, attachments: ["statement.pdf"], updated_at: stamp },
    { id: uid(), sender: "Jordan Lee", sender_email: "jordan@example.test", subject: "Coffee next week?", snippet: "Are you free Thursday afternoon?", body: "Hi Alex,\n\nAre you free Thursday afternoon for coffee?\n\nJordan", date: addDays(today, -1), important: true, handled: false, starred: false, attachments: [], updated_at: stamp },
    { id: uid(), sender: "Campus Office", sender_email: "office@example.edu", subject: "Workshop reminder", snippet: "The writing workshop is Friday.", body: "Reminder: the writing workshop is Friday at 3.", date: addDays(today, -2), important: false, handled: false, starred: false, attachments: [], updated_at: stamp },
  ];
  data.vip_senders = [{ id: uid(), email: "jordan@example.test", name: "Jordan Lee", updated_at: stamp }];
  data.importance_rules = [{ id: uid(), keyword: "statement", updated_at: stamp }];
  data.accounts = [
    { id: checkingId, name: "Everyday checking", type: "checking", balance: 286.4, as_of: today, institution: "Neighborhood Bank", plaid_item_id: null, plaid_account_id: null, updated_at: stamp },
    { id: savingsId, name: "Savings", type: "savings", balance: 180, as_of: today, institution: "Neighborhood Bank", plaid_item_id: null, plaid_account_id: null, updated_at: stamp },
  ];

  const spendCycle = [
    { description: "Corner market", amount: -28.46, category: "Groceries" },
    { description: "Bus pass reload", amount: -20, category: "Transport" },
    { description: "Cafe", amount: -4.75, category: "Dining" },
    { description: "Pharmacy", amount: -12.18, category: "Health" },
    { description: "Harbor Market lunch", amount: -9.4, category: "Dining" },
    { description: "Thrift find", amount: -14, category: "Shopping" },
    { description: "Zelle to Sam", amount: -15, category: "Cash App/Zelle" },
  ];
  data.transactions = [];
  for (let offset = 59; offset >= 0; offset -= 1) {
    const date = addDays(today, -offset);
    if (weekdayIndex(date) === 5) {
      data.transactions.push({
        id: uid(), account_id: checkingId, date, description: "Weekly pay", amount: 412, category: "Income", pending: false, source: "csv",
        import_hash: importHash("Everyday checking", date, 412, "Weekly pay"), plaid_transaction_id: null, updated_at: stamp,
      });
    }
    if (offset % 2 === 0 || offset < 8) {
      const item = spendCycle[offset % spendCycle.length];
      const amount = Number((item.amount - (offset % 5) * 0.35).toFixed(2));
      data.transactions.push({
        id: uid(), account_id: checkingId, date, description: item.description, amount, category: item.category, pending: false, source: "csv",
        import_hash: importHash("Everyday checking", date, amount, item.description), plaid_transaction_id: null, updated_at: stamp,
      });
    }
  }

  data.category_rules = [
    { id: uid(), pattern: "market", category: "Groceries", updated_at: stamp },
    { id: uid(), pattern: "cafe", category: "Dining", updated_at: stamp },
  ];
  const weekEnd = addDays(today, 6);
  data.budgets = [
    { id: uid(), period_start: today, period_end: weekEnd, category: "Groceries", amount: 55, updated_at: stamp },
    { id: uid(), period_start: today, period_end: weekEnd, category: "Dining", amount: 20, updated_at: stamp },
    { id: uid(), period_start: today, period_end: weekEnd, category: "Transport", amount: 25, updated_at: stamp },
    { id: uid(), period_start: today, period_end: weekEnd, category: "Cash App/Zelle", amount: 15, updated_at: stamp },
    { id: uid(), period_start: today, period_end: weekEnd, category: "Shopping", amount: 20, updated_at: stamp },
  ];
  data.bills = [
    { id: uid(), name: "Phone", amount: 35, amount_varies: false, due_date: addDays(today, 2), repeat: "monthly", autopay: true, paid_dates: [], updated_at: stamp },
    { id: uid(), name: "Electric", amount: 62, amount_varies: true, due_date: addDays(today, 9), repeat: "monthly", autopay: false, paid_dates: [], updated_at: stamp },
    { id: uid(), name: "Rent", amount: 780, amount_varies: false, due_date: addDays(today, 12), repeat: "monthly", autopay: true, paid_dates: [], updated_at: stamp },
  ];
  data.subscriptions = [
    { id: uid(), name: "Music", amount: 11.99, cycle: "monthly", last_charge: addDays(today, -12), updated_at: stamp },
    { id: uid(), name: "Cloud notes", amount: 2.99, cycle: "monthly", last_charge: addDays(today, -6), updated_at: stamp },
  ];
  data.savings_goals = [{ id: savingsGoalId, name: "Emergency fund", target: 600, saved: 180, target_date: `${today.slice(0, 4)}-12-15`, updated_at: stamp }];
  data.savings_entries = [{ id: uid(), goal_id: savingsGoalId, amount: 40, date: addDays(today, -3), note: "Friday transfer", updated_at: stamp }];
  data.debts = [{ id: debtId, creditor: "Store card", starting_balance: 480, current_balance: 310, apr: 22.9, minimum_payment: 25, due_day: 18, updated_at: stamp }];
  data.debt_payments = [{ id: uid(), debt_id: debtId, amount: 40, date: addDays(today, -10), updated_at: stamp }];

  data.checkins = [];
  data.water_logs = [];
  data.meals = [];
  for (let offset = 59; offset >= 1; offset -= 1) {
    const date = addDays(today, -offset);
    const mood = 3 + ((offset + 1) % 3);
    const sleep = offset % 9 === 0 ? 5.5 : 6.5 + (offset % 3) * 0.5;
    const water = 4 + (offset % 4);
    data.checkins.push({
      id: uid(),
      date,
      mood,
      energy: 2 + (offset % 3),
      sleep_hours: sleep,
      water,
      exercise_min: offset % 2 === 0 ? 20 + (offset % 3) * 5 : 0,
      note: offset % 7 === 0 ? "A slower evening after the shift." : "Felt steady after the shift.",
      extras: {},
      updated_at: stamp,
    });
    data.water_logs.push({ id: uid(), date, time: "08:20", amount: Math.min(2, water), updated_at: stamp });
    data.water_logs.push({ id: uid(), date, time: "13:10", amount: Math.max(1, water - 2), updated_at: stamp });
    data.meals.push({ id: uid(), date, time: "08:10", type: "breakfast", description: offset % 2 ? "Oats and fruit" : "Toast and tea", favorite_id: null, updated_at: stamp });
    if (offset % 2 === 0) data.meals.push({ id: uid(), date, time: "12:40", type: "lunch", description: "Rice bowl", favorite_id: null, updated_at: stamp });
  }
  data.water_logs.push(
    { id: uid(), date: today, time: "08:15", amount: 2, updated_at: stamp },
    { id: uid(), date: today, time: "10:40", amount: 2, updated_at: stamp },
    { id: uid(), date: today, time: "12:05", amount: 1, updated_at: stamp },
  );
  data.checkins.push({
    id: uid(),
    date: today,
    mood: 4,
    energy: 3,
    sleep_hours: 7,
    water: 5,
    exercise_min: 20,
    note: "Felt steady this morning.",
    extras: {},
    updated_at: stamp,
  });
  data.meals.unshift(
    { id: uid(), date: today, time: "08:10", type: "breakfast", description: "Oats and fruit", favorite_id: null, updated_at: stamp },
    { id: uid(), date: today, time: "12:35", type: "lunch", description: "Rice bowl", favorite_id: null, updated_at: stamp },
  );
  data.meal_favorites = [
    { id: uid(), type: "breakfast", description: "Oats and fruit", updated_at: stamp },
    { id: uid(), type: "lunch", description: "Rice bowl", updated_at: stamp },
    { id: uid(), type: "dinner", description: "Soup and bread", updated_at: stamp },
  ];

  data.career_goals = [{ id: uid(), title: "Apply to two roles", notes: "Focus on coordinator and analyst roles", target_date: addDays(today, 30), updated_at: stamp }];
  data.applications = [
    { id: uid(), organization: "Harbor Market", role: "Shift lead", status: "applied", applied_on: addDays(today, -8), follow_up: addDays(today, -1), contact: "Hiring team", notes: "Applied after the Friday shift.", updated_at: stamp },
    { id: uid(), organization: "Sample Studio", role: "Coordinator", status: "interview", applied_on: addDays(today, -14), follow_up: addDays(today, 3), contact: "Riley Chen", notes: "", updated_at: stamp },
  ];
  data.credentials = [{ id: uid(), name: "Food handler card", issued: addDays(today, -300), expires: addDays(today, 20), updated_at: stamp }];
  data.career_contacts = [{ id: uid(), name: "Riley Chen", organization: "Sample Studio", email: "riley@example.test", notes: "Met at the workshop", updated_at: stamp }];
  data.documents = [{ id: uid(), name: "lease-summary.txt", folder: "finance", file_path: "demo/lease.txt", mime: "text/plain", size: 120, expiry: addDays(today, 90), notes: "Keep with rent receipts", uploaded_at: stamp, data_url: "data:text/plain,Lease%20summary", updated_at: stamp }];
  data.connections = data.connections.map((connection) =>
    connection.provider === "csv"
      ? { ...connection, status: "connected", last_sync: stamp, detail: "Sample CSV loaded" }
      : connection,
  );
  data.alerts = [
    { id: uid(), type: "bill", message: "Phone is due in 2 days.", related_id: data.bills[0].id, created_at: stamp, dismissed_at: null, updated_at: stamp },
  ];
  data.assistant_notes = [
    { id: uid(), kind: "insight", body: "Short sleep and next-day spending still need more days before a pattern is shown.", created_at: stamp, updated_at: stamp },
  ];

  const sunday = uid();
  const laundry = uid();
  const tidy = uid();
  const bodyReset = uid();
  const plants = uid();
  data.routines = [
    { id: sunday, title: "Sunday house reset", area: "home", cadence: "weekly", weekdays: [0], notes: "A calm start to the week.", updated_at: stamp },
    { id: laundry, title: "Weekly laundry", area: "home", cadence: "weekly", weekdays: [3], notes: "Work shirts first.", updated_at: stamp },
    { id: tidy, title: "Daily room tidy", area: "home", cadence: "daily", weekdays: [], notes: "", updated_at: stamp },
    { id: plants, title: "Plant care", area: "home", cadence: "weekly", weekdays: [3], notes: "Fern and pothos.", updated_at: stamp },
    { id: bodyReset, title: "Sunday body reset", area: "care", cadence: "weekly", weekdays: [0], notes: "Stretch, moisturize, and set out clothes.", updated_at: stamp },
  ];
  const routineItems: [string, string[]][] = [
    [sunday, ["Clear the sink", "Plan the week", "Restock basics"]],
    [laundry, ["Wash", "Dry", "Put away"]],
    [tidy, ["Make the bed", "Clear one surface", "Put dishes away"]],
    [plants, ["Water fern", "Water pothos", "Wipe leaves"]],
    [bodyReset, ["Stretch", "Moisturize", "Lay out clothes"]],
  ];
  data.routine_items = routineItems.flatMap(([routineId, titles]) =>
    titles.map((title, index) => ({ id: uid(), routine_id: routineId, title, sort: index, updated_at: stamp })),
  );
  const tidyItems = data.routine_items.filter((item) => item.routine_id === tidy);
  const laundryItems = data.routine_items.filter((item) => item.routine_id === laundry);
  const sundayItems = data.routine_items.filter((item) => item.routine_id === sunday);
  const weekPeriod = (() => {
    const date = new Date(`${today}T12:00:00Z`);
    const shift = (date.getUTCDay() + 6) % 7;
    date.setUTCDate(date.getUTCDate() - shift);
    return date.toISOString().slice(0, 10);
  })();
  data.routine_checks = [
    { id: uid(), routine_id: tidy, item_id: tidyItems[0].id, period: today, done: true, updated_at: stamp },
    { id: uid(), routine_id: tidy, item_id: tidyItems[1].id, period: today, done: true, updated_at: stamp },
    { id: uid(), routine_id: sunday, item_id: sundayItems[0].id, period: weekPeriod, done: true, updated_at: stamp },
    { id: uid(), routine_id: sunday, item_id: sundayItems[1].id, period: weekPeriod, done: true, updated_at: stamp },
  ];
  if (weekdayIndex(today) === 3) {
    data.routine_checks.push({ id: uid(), routine_id: laundry, item_id: laundryItems[0].id, period: addDays(today, -((weekdayIndex(today) + 6) % 7)), done: true, updated_at: stamp });
  }

  data.appointments = [
    { id: uid(), title: "Dental cleaning", kind: "Medical", date: addDays(today, 4), start: "10:00", end: "10:45", provider: "Dr. Hale", place: "Harbor Dental", address: "18 Willow Street", phone: "555-0142", notes: "Bring the insurance card.", reminder_min: 60, updated_at: stamp },
    { id: uid(), title: "Hair trim", kind: "Beauty", date: addDays(today, 11), start: "15:30", end: "16:15", provider: "Mina", place: "North Studio", address: "4 Cedar Lane", phone: "555-0190", notes: "", reminder_min: 30, updated_at: stamp },
    { id: uid(), title: "Eye exam", kind: "Medical", date: addDays(today, 18), start: "09:15", end: "10:00", provider: "Dr. Pell", place: "Lumen Optical", address: "220 Market Street", phone: "555-0118", notes: "Bring current glasses.", reminder_min: 45, updated_at: stamp },
    { id: uid(), title: "Interview: Sample Studio", kind: "Work", date: addDays(today, 6), start: "14:00", end: "14:45", provider: "Riley Chen", place: "Sample Studio", address: "9 Harbor Ave", phone: "555-0177", notes: "Coordinator role.", reminder_min: 60, updated_at: stamp },
    { id: uid(), title: "Pharmacy pickup", kind: "Personal", date: addDays(today, 1), start: "17:30", end: "17:45", provider: "", place: "Willow Pharmacy", address: "12 Willow Street", phone: "555-0104", notes: "", reminder_min: 20, updated_at: stamp },
    { id: uid(), title: "Last dental visit", kind: "Medical", date: addDays(today, -40), start: "10:00", end: "10:40", provider: "Dr. Hale", place: "Harbor Dental", address: "18 Willow Street", phone: "555-0142", notes: "", reminder_min: 60, updated_at: stamp },
  ];
  data.beauty_items = [
    { id: uid(), name: "Brows", last_done: addDays(today, -18), interval_count: 3, interval_unit: "weeks", cost: 18, provider: "North Studio", notes: "", updated_at: stamp },
    { id: uid(), name: "Nails", last_done: addDays(today, -10), interval_count: 2, interval_unit: "weeks", cost: 32, provider: "Harbor Nails", notes: "", updated_at: stamp },
    { id: uid(), name: "Hair", last_done: addDays(today, -40), interval_count: 8, interval_unit: "weeks", cost: 45, provider: "Mina", notes: "", updated_at: stamp },
    { id: uid(), name: "Facial shaving", last_done: addDays(today, -5), interval_count: 7, interval_unit: "days", cost: null, provider: "", notes: "", updated_at: stamp },
    { id: uid(), name: "Lashes", last_done: addDays(today, -12), interval_count: 3, interval_unit: "weeks", cost: 55, provider: "Lumen", notes: "", updated_at: stamp },
    { id: uid(), name: "Skin treatment", last_done: addDays(today, -21), interval_count: 4, interval_unit: "weeks", cost: 40, provider: "North Studio", notes: "", updated_at: stamp },
  ];
  const boardId = uid();
  const year = Number(today.slice(0, 4)) + (today.slice(5) >= "11-01" ? 1 : 0);
  data.vision_boards = [{ id: boardId, year, title: `${year} vision`, updated_at: stamp }];
  data.vision_items = [
    ...VISION_TILES.map((image_url, index) => ({
      id: uid(), board_id: boardId, kind: "image" as const, body: ["Quiet mornings", "A small cushion", "Room to rest", "Walks by the water"][index],
      image_url, goal_id: null, milestone_id: null, updated_at: stamp,
    })),
    { id: uid(), board_id: boardId, kind: "statement", body: "Keep a steadier week, with room to rest.", image_url: "", goal_id: null, milestone_id: null, updated_at: stamp },
    { id: uid(), board_id: boardId, kind: "statement", body: "Build a small cushion and finish the certificate.", image_url: "", goal_id: goalSave, milestone_id: null, updated_at: stamp },
    { id: uid(), board_id: boardId, kind: "goal", body: "Emergency fund", image_url: "", goal_id: goalSave, milestone_id: null, updated_at: stamp },
  ];
  data.brain_dump = [
    { id: uid(), body: "Ask about the Saturday market hours", done: false, created_at: stamp, updated_at: stamp },
    { id: uid(), body: "Look up a quieter walking route", done: false, created_at: stamp, updated_at: stamp },
    { id: uid(), body: "Find a birthday card for Jordan", done: false, created_at: stamp, updated_at: stamp },
    { id: uid(), body: "Compare two rice cookers before payday", done: false, created_at: stamp, updated_at: stamp },
    { id: uid(), body: "Save the soup recipe from Sunday", done: false, created_at: stamp, updated_at: stamp },
    { id: uid(), body: "Return the library tote", done: true, created_at: addDays(today, -2) + "T18:00:00.000Z", updated_at: stamp },
    { id: uid(), body: "Text Mina about the trim", done: true, created_at: addDays(today, -4) + "T11:00:00.000Z", updated_at: stamp },
  ];
  data.coach_messages = [
    { id: uid(), role: "user", body: "Help me pick three priorities.", created_at: stamp, updated_at: stamp },
    { id: uid(), role: "assistant", body: "Keep the dentist at 11, then the shift huddle. Laundry can wait until after work. A short walk still fits after 9.", created_at: stamp, updated_at: stamp },
    { id: uid(), role: "user", body: "I feel a bit behind.", created_at: stamp, updated_at: stamp },
    { id: uid(), role: "assistant", body: "Start with the smallest open item: water the plants. Then lay out tomorrow’s clothes. You do not have to finish the whole list tonight.", created_at: stamp, updated_at: stamp },
  ];
  return data;
}
