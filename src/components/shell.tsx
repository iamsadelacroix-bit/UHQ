"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Briefcase,
  CalendarDays,
  FileText,
  Flower2,
  Heart,
  HeartPulse,
  Home,
  Inbox,
  Lightbulb,
  ListTodo,
  MessageCircle,
  LayoutGrid,
  Palette,
  Plus,
  Search,
  Settings,
  Sparkles,
  Star,
  Sun,
  SunMedium,
  Wallet,
  Clock3,
} from "lucide-react";
import { useEffect, useState } from "react";
import { todayISO, nowTime } from "@/lib/dates";
import { isStandalone } from "@/lib/install";
import { captureInstallPrompt } from "@/lib/install-prompt";
import { InstallLifeHQ } from "./install-life-hq";
import { useClock } from "@/lib/clock";
import { uid, nowIso } from "@/lib/ids";
import { hubHref, hubName } from "@/lib/prefs";
import { apiFetch } from "@/lib/api-client";
import { useLife } from "@/lib/store";
import { Button, Card, Field, Modal, inputClass } from "./ui";
import { saveMessage } from "@/lib/sync";
import { WelcomeTour } from "./welcome-tour";
import { SmartAdd } from "./smart-add";

const ICONS = {
  today: Home,
  planner: CalendarDays,
  misc: Sparkles,
  wellness: HeartPulse,
  more: LayoutGrid,
  hubs: LayoutGrid,
  money: Wallet,
  home: Home,
  appointments: Clock3,
  beauty: Flower2,
  vision: Star,
  coach: MessageCircle,
  design: Palette,
  insights: Lightbulb,
  tasks: ListTodo,
  briefings: SunMedium,
  inbox: Inbox,
  career: Briefcase,
  documents: FileText,
  settings: Settings,
} as const;

const SIDEBAR_GROUPS = [
  { label: "Daily", ids: ["today", "briefings", "planner", "appointments", "coach"] },
  { label: "Self & home", ids: ["home", "wellness", "beauty"] },
  { label: "Money & future", ids: ["money", "vision", "misc"] },
  { label: "More hubs", ids: ["insights", "inbox", "career", "documents", "tasks"] },
];

const CUSTOM_ICONS = {
  sparkles: Sparkles,
  heart: Heart,
  star: Star,
  sun: Sun,
} as const;

function navIcon(id: string, customIcon?: string) {
  return ICONS[id as keyof typeof ICONS] ?? CUSTOM_ICONS[customIcon as keyof typeof CUSTOM_ICONS] ?? Sparkles;
}

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { ready, mode, blockedReason, data, offline, pending, paused, unreachable, saveFailed, error, canWrite, update, retrySave } = useLife();
  const [quick, setQuick] = useState(false);
  const [quickDate, setQuickDate] = useState<string | null>(null);
  const [hubsOpen, setHubsOpen] = useState(false);
  const [hubsPath, setHubsPath] = useState(pathname);
  if (pathname !== hubsPath) {
    setHubsPath(pathname);
    setHubsOpen(false);
  }
  const [jump, setJump] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const prefs = data.settings.prefs;
  const tabs = (prefs?.tabs ?? ["today", "planner", "wellness", "money", "hubs"]).filter((id) => !(prefs?.hiddenTabs ?? []).includes(id)).slice(0, 5);
  const shownTabs = tabs.includes("hubs") || tabs.includes("more") ? tabs.map((id) => id === "more" ? "hubs" : id) : [...tabs.slice(0, 4), "hubs"];

  useEffect(() => {
    let refresh: (() => void) | undefined;
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").then((registration) => {
        refresh = () => {
          if (document.visibilityState === "visible") void registration.update();
        };
        document.addEventListener("visibilitychange", refresh);
      });
    }
    const stopInstall = captureInstallPrompt();
    const sync = () => {
      setStandalone(isStandalone());
      setNarrow(window.innerWidth < 768);
    };
    sync();
    window.addEventListener("resize", sync);
    const onQuickAdd = (event: Event) => {
      const date = (event as CustomEvent<{ date?: string }>).detail?.date;
      setQuickDate(date ?? null);
      setQuick(true);
    };
    window.addEventListener("lifehq:quick-add", onQuickAdd);
    return () => {
      window.removeEventListener("resize", sync);
      window.removeEventListener("lifehq:quick-add", onQuickAdd);
      if (refresh) document.removeEventListener("visibilitychange", refresh);
      stopInstall();
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (canWrite && pathname !== "/setup" && pathname !== "/sign-in" && pathname !== "/consent" && !data.settings.setup_completed && mode === "production") {
      router.replace("/setup");
    }
  }, [ready, mode, canWrite, data.settings.setup_completed, pathname, router]);

  useEffect(() => {
    if (!ready || mode !== "production" || !canWrite || offline) return;
    if (pathname === "/consent" || pathname === "/sign-in") return;
    void apiFetch("/api/consent").then(async (response) => {
      if (!response.ok) return;
      const payload = await response.json();
      window.localStorage.setItem("lifehq.analytics.consent", payload.analytics_consent ? "1" : "0");
      if (!payload.current) router.replace("/consent");
    }).catch(() => undefined);
  }, [ready, mode, canWrite, offline, pathname, router]);

  // Once the account is open, keep every main screen on the device so Life HQ opens without signal.
  useEffect(() => {
    if (!ready || !canWrite || offline || !("serviceWorker" in navigator)) return;
    const timer = window.setTimeout(() => {
      void navigator.serviceWorker.ready.then((registration) => registration.active?.postMessage({ type: "KEEP_PAGES" }));
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [ready, canWrite, offline]);

  const unreadBriefing = data.briefings.some((item) => !item.read_at);
  const cover = prefs?.design.cover;

  if (!ready) return <div className="grid min-h-screen place-items-center text-[var(--muted)]">Opening Life HQ…</div>;
  if (canWrite && mode === "production" && !data.settings.setup_completed && pathname !== "/setup" && pathname !== "/sign-in" && pathname !== "/consent") {
    return <div className="grid min-h-screen place-items-center text-[var(--muted)]">Opening Life HQ…</div>;
  }
  if (mode === "blocked") {
    return (
      <main className="mx-auto grid min-h-screen max-w-lg place-items-center p-6 text-center">
        <div>
          <h1 className="font-heading text-4xl">Life HQ is closed</h1>
          <p className="mt-3 text-[var(--muted)]">{blockedReason}</p>
        </div>
      </main>
    );
  }
  if (paused) {
    return (
      <main className="mx-auto grid min-h-screen max-w-lg place-items-center p-6 text-center">
        <div>
          <h1 className="font-heading text-4xl">Life HQ is paused</h1>
          <p className="mt-3 text-[var(--muted)]">Your account is resting and will be back soon. Your data is kept.</p>
          <Button className="mt-4" onClick={retrySave}>Try again</Button>
        </div>
      </main>
    );
  }
  if (unreachable) {
    return (
      <main className="mx-auto grid min-h-screen max-w-lg place-items-center p-6 text-center">
        <div>
          <h1 className="font-heading text-4xl">Can’t reach Life HQ</h1>
          <p className="mt-3 text-[var(--muted)]">Check your connection. After you’ve opened your account once on this device, it opens without signal too.</p>
          <Button className="mt-4" onClick={retrySave}>Try again</Button>
        </div>
      </main>
    );
  }
  const saving = saveMessage({ offline, pending, failed: saveFailed });

  const showTour = mode === "production" && canWrite && data.settings.setup_completed && !prefs.welcomeTourSeen && pathname !== "/consent" && pathname !== "/setup";

  return (
    <div className="page-wash min-h-screen text-[var(--ink)]">
      {showTour ? <WelcomeTour onDone={() => update((draft) => { draft.settings.prefs.welcomeTourSeen = true; })} /> : null}
      <aside className="app-sidebar fixed inset-y-0 left-0 hidden w-[244px] overflow-auto p-4 md:flex md:flex-col">
        <Link href="/today" className="mb-4 flex items-center gap-3 px-2">
          <span className="brand-logo">L</span>
          <span>
            <span className="font-heading block text-lg">Life HQ</span>
            <span className="block text-[10.5px] font-semibold text-[var(--ink-muted)]">Private space</span>
          </span>
        </Link>
        <nav className="grid flex-1 gap-3">
          {SIDEBAR_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="nav-group-label">{group.label}</p>
              {group.ids.map((id) => {
                const Icon = navIcon(id);
                const href = hubHref(id);
                const active = pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <Link key={id} href={href} className={`nav-item ${active ? "active" : ""}`}>
                    <span className="flex items-center gap-2"><Icon size={16} aria-hidden />{hubName(data, id)}</span>
                    {id === "briefings" && unreadBriefing ? <span className="nav-pill-count">1</span> : null}
                  </Link>
                );
              })}
            </div>
          ))}
          {(prefs?.customHubs ?? []).map((hub) => (
            <Link key={hub.id} href={hubHref(hub.id)} className={`nav-item ${pathname.startsWith(hubHref(hub.id)) ? "active" : ""}`}>{hub.name}</Link>
          ))}
        </nav>
        <div className="mt-3 border-t border-[var(--border-subtle)] pt-3">
          <Link href="/design" className={`nav-item ${pathname.startsWith("/design") ? "active" : ""}`}><span className="flex items-center gap-2"><Palette size={16} />Design Studio</span></Link>
          <Link href="/settings" className={`nav-item ${pathname.startsWith("/settings") ? "active" : ""}`}><span className="flex items-center gap-2"><Settings size={16} />Settings</span></Link>
        </div>
      </aside>

      <div className="md:pl-[244px]">
        <div className="mx-auto max-w-[1180px] px-[max(18px,env(safe-area-inset-left))] pb-44 pt-[max(12px,env(safe-area-inset-top))] pr-[max(18px,env(safe-area-inset-right))] md:px-[30px] md:pb-10 md:pt-6">
          <div className="mb-4 hidden items-center justify-end gap-2 md:flex">
            <button className="pill-btn muted" onClick={() => setJump(true)}><Search size={15} /> Jump to a hub <span className="kbd">⌘K</span></button>
            <button className="pill-btn" onClick={() => update((draft) => {
              const order = ["atelier", "midnight", "stickers"] as const;
              const current = draft.settings.prefs.design.look;
              const next = order[(Math.max(0, order.indexOf(current as typeof order[number])) + 1) % order.length];
              draft.settings.prefs.design.look = next;
              draft.settings.theme = next === "midnight" ? "dark" : "light";
            })}>{prefs?.design.look === "midnight" ? "Velvet Midnight" : prefs?.design.look === "stickers" ? "Cool Girl Scrapbook" : "Atelier Tiffany"}</button>
            <Link href="/misc" className="pill-btn">Brain dump</Link>
            <button className="pill-btn primary" onClick={() => setQuick(true)}><Plus size={15} /> Quick add</button>
          </div>
          {cover ? <div className="cover-band mb-3" style={{ backgroundImage: `url(${cover})` }} /> : null}
          {mode === "demo" ? (
            <p className="demo-banner" role="status">Demo · sample data stays on this device</p>
          ) : null}
          <ResetNotice />
          {!data.settings.install_hint_dismissed && pathname === "/today" && !standalone ? (
            <p className="mb-3 text-sm">
              {narrow ? "Add Life HQ to your Home Screen." : "Install Life HQ on this computer."}{" "}
              <InstallLifeHQ compact onDone={() => update((draft) => { draft.settings.install_hint_dismissed = true; })} />
              {" · "}
              <button className="text-[var(--muted)]" onClick={() => update((draft) => { draft.settings.install_hint_dismissed = true; })}>Dismiss</button>
            </p>
          ) : null}
          {!canWrite && mode === "production" && !error ? <p className="sync-note" role="status">Changes are paused until a full load succeeds.</p> : null}
          {saving && mode === "production" ? (
            <div className="sync-note" role="status">
              <span>{saving}</span>
              <button type="button" onClick={retrySave}>Try now</button>
            </div>
          ) : null}
          {error ? <p className="sync-note" role="alert">{error}</p> : null}
          {children}
        </div>
      </div>

      <div className={`dock-wrap md:hidden ${hubsOpen ? "hidden" : ""}`}>
        <nav className="dock" aria-label="Primary">
          {shownTabs.map((id) => {
            const custom = prefs?.customHubs.find((hub) => hub.id === id);
            const Icon = navIcon(id, custom?.icon);
            const href = hubHref(id);
            const pinned = shownTabs.filter((tab) => tab !== "hubs").map((tab) => hubHref(tab));
            const active = id === "hubs" ? hubsOpen || !pinned.some((path) => pathname.startsWith(path)) : pathname.startsWith(href);
            if (id === "hubs") {
              return (
                <button key={id} type="button" className={`dock-item ${active ? "active" : ""}`} onClick={() => setHubsOpen(true)}>
                  <Icon size={19} aria-hidden />
                  Hubs
                </button>
              );
            }
            return (
              <Link key={id} href={href} className={`dock-item ${active ? "active" : ""}`}>
                <Icon size={19} aria-hidden />
                {hubName(data, id)}
              </Link>
            );
          })}
        </nav>
      </div>

      <Link href="/misc" className="sr-only" aria-label="Open brain dump">Brain dump</Link>
      <button className="sr-only" aria-label="Quick add" onClick={() => { setQuickDate(null); setQuick(true); }}>Quick add</button>

      {hubsOpen ? <HubsSheet onClose={() => setHubsOpen(false)} /> : null}
      <ModalJump open={jump} onClose={() => setJump(false)} />
      <QuickAdd open={quick} date={quickDate} onClose={() => { setQuick(false); setQuickDate(null); }} />
    </div>
  );
}

function HubsSheet({ onClose }: { onClose: () => void }) {
  const { data } = useLife();
  const groups = [
    { label: "Daily", ids: ["briefings", "appointments", "coach", "inbox"] },
    { label: "Self & home", ids: ["home", "beauty", "wellness"] },
    { label: "Money & future", ids: ["vision", "misc", "insights"] },
    { label: "Library & look", ids: ["career", "documents", "design"] },
  ];
  const tones: Record<string, string> = {
    briefings: "tiffany", appointments: "tiffany", coach: "baby", inbox: "sage",
    home: "sage", beauty: "coral", wellness: "baby",
    vision: "gold", misc: "orchid", insights: "tiffany",
    career: "baby", documents: "sage", design: "coral",
  };
  const notes: Record<string, string> = {
    briefings: data.briefings.some((item) => !item.read_at) ? "Unread" : "Today",
    appointments: `${data.appointments.filter((item) => item.date >= todayISO(new Date(), data.settings.prefs.timezone || undefined)).length} upcoming`,
    coach: data.briefings.some((item) => !item.read_at) ? "1 nudge" : "Ready",
    inbox: `${data.email_cache.filter((item) => item.important && !item.handled).length} unread`,
    home: data.routines[0]?.title ?? "Routines",
    beauty: `${data.beauty_items.length} rituals`,
    wellness: data.checkins.some((item) => item.date === todayISO(new Date(), data.settings.prefs.timezone || undefined)) ? "Checked in" : "Check-in",
    vision: data.goals.find((goal) => goal.pinned)?.title ?? "Goals",
    misc: `${data.brain_dump.filter((item) => !item.done).length} notes`,
    insights: "Health · spend",
    career: "Goals",
    documents: "Private",
    design: "Themes",
  };
  return (
    <>
      <button className="sheet-scrim" aria-label="Close hubs" onClick={onClose} />
      <section className="hubs-sheet sheet-in" role="dialog" aria-label="All hubs">
        <div className="sheet-grabber" />
        <div className="mb-2 flex items-start justify-between">
          <div>
            <p className="screen-kicker">All hubs</p>
            <h1 className="sheet-title">Where to next?</h1>
          </div>
          <button className="icon-btn" aria-label="Close" onClick={onClose}>×</button>
        </div>
        {groups.map((group) => (
          <div key={group.label}>
            <p className="hub-group">{group.label}</p>
            <div className="hub-grid">
              {group.ids.map((id) => {
                const Icon = navIcon(id);
                return (
                  <Link key={id} href={hubHref(id)} className={`hub-tile ${tones[id] ?? "baby"}`}>
                    <Icon size={18} aria-hidden />
                    <span className="hub-name">{hubName(data, id)}</span>
                    <span className="hub-note">{notes[id]}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
        <div className="mt-3 flex flex-wrap gap-3 text-sm font-semibold text-[var(--brand-deep)]">
          <Link className="tap inline-flex items-center" href="/misc">Open brain dump</Link>
          <Link className="tap inline-flex items-center" href="/tasks">Tasks</Link>
          <Link className="tap inline-flex items-center" href="/briefings">Briefings</Link>
          <Link className="tap inline-flex items-center" href="/settings">Settings</Link>
        </div>
      </section>
    </>
  );
}

function ModalJump({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data } = useLife();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const ids = ["today", "planner", "wellness", "money", "home", "appointments", "beauty", "vision", "misc", "coach", "insights", "inbox", "career", "documents", "tasks", "briefings", "design", "settings", ...data.settings.prefs.customHubs.map((hub) => hub.id)];
  if (!open) return null;
  return (
    <Modal title="Jump to a hub" open={open} onClose={onClose}>
      <input className={inputClass} autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search hubs" />
      <div className="mt-3 grid gap-1">
        {ids.filter((id) => hubName(data, id).toLowerCase().includes(query.toLowerCase())).map((id) => (
          <button key={id} className="tap rounded-xl px-3 text-left text-sm" onClick={() => { router.push(hubHref(id)); onClose(); }}>{hubName(data, id)}</button>
        ))}
      </div>
    </Modal>
  );
}

function QuickAdd({ open, date, onClose }: { open: boolean; date?: string | null; onClose: () => void }) {
  const { update } = useLife();
  const { now, zone } = useClock();
  const router = useRouter();
  const [kind, setKind] = useState("smart");
  const [title, setTitle] = useState("");
  const today = date || todayISO(now, zone);

  function save() {
    if (!title.trim() && kind !== "water" && kind !== "checkin") return;
    update((draft) => {
      const stamp = nowIso();
      if (kind === "dump") {
        draft.brain_dump.unshift({ id: uid(), body: title.trim(), done: false, created_at: stamp, updated_at: stamp });
      } else if (kind === "task") {
        draft.tasks.unshift({ id: uid(), title: title.trim(), notes: "", date: today, start: null, end: null, priority_rank: null, done: false, hub_tag: "personal", repeat_rule: "none", due_date: today, completed_at: null, updated_at: stamp });
      } else if (kind === "event") {
        draft.calendar_events.unshift({ id: uid(), title: title.trim(), date: today, start: nowTime(now, zone), end: null, source: "manual", external_id: null, location: "", updated_at: stamp });
      } else if (kind === "appointment") {
        draft.appointments.unshift({ id: uid(), title: title.trim(), kind: draft.settings.prefs.appointmentTypes[0] ?? "Personal", date: today, start: nowTime(now, zone), end: null, provider: "", place: "", address: "", phone: "", notes: "", reminder_min: 30, updated_at: stamp });
      } else if (kind === "meal") {
        draft.meals.unshift({ id: uid(), date: today, time: nowTime(now, zone), type: "snack", description: title.trim(), favorite_id: null, updated_at: stamp });
      } else if (kind === "water") {
        draft.water_logs.unshift({ id: uid(), date: today, time: nowTime(now, zone), amount: 1, updated_at: stamp });
      } else if (kind === "expense") {
        draft.transactions.unshift({ id: uid(), account_id: draft.accounts[0]?.id ?? null, date: today, description: title.trim(), amount: -Math.abs(Number(title) || 0) || -1, category: "Other", pending: false, source: "manual", import_hash: uid(), plaid_transaction_id: null, updated_at: stamp });
      } else if (kind === "note") {
        draft.home_notes.unshift({ id: uid(), title: title.trim(), body: "", updated_at: stamp });
      } else if (kind === "checkin") {
        router.push("/wellness");
      }
    });
    setTitle("");
    onClose();
  }

  return (
    <Modal title="Quick add" open={open} onClose={onClose}>
      <div className="grid gap-3">
        <div className="flex flex-wrap gap-2">
          {[["smart", "✨ Say it"], ["dump", "Brain dump"], ["task", "Task"], ["appointment", "Appointment"], ["event", "Event"], ["meal", "Meal"], ["water", "Water"], ["expense", "Expense"], ["checkin", "Check-in"]].map(([id, label]) => (
            <button key={id} className={`tap rounded-full px-3 py-2 text-sm ${kind === id ? "chip-on" : "border border-[var(--line)]"}`} onClick={() => setKind(id)}>{label}</button>
          ))}
        </div>
        {kind === "smart" ? <SmartAdd onDone={onClose} /> : null}
        {kind !== "smart" && kind !== "water" && kind !== "checkin" ? (
          <Field label={kind === "dump" ? "What's on your mind?" : kind === "expense" ? "Amount" : "Title"}>
            <input className={inputClass} value={title} onChange={(event) => setTitle(event.target.value)} />
          </Field>
        ) : null}
        {kind !== "smart" ? <Button onClick={save}>Save</Button> : null}
      </div>
    </Modal>
  );
}

function ResetNotice() {
  const { mode } = useLife();
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (mode !== "production") return;
    void apiFetch("/api/account/notice").then(async (response) => {
      if (!response.ok) return;
      const payload = await response.json();
      setShow(Boolean(payload.reset));
    }).catch(() => undefined);
  }, [mode]);
  if (!show) return null;
  return (
    <div className="mb-3 rounded-2xl bg-[var(--background-100)] px-3 py-2 text-sm" role="status">
      An admin reset your password. If you did not ask for that, change the password and tell someone you trust.{" "}
      <button className="font-medium text-[var(--brand)]" onClick={() => void apiFetch("/api/account/notice", { method: "POST" }).then(() => setShow(false))}>Got it</button>
    </div>
  );
}

export function MoreScreen() {
  const { data, update } = useLife();
  const links = ["briefings", "money", "home", "appointments", "beauty", "vision", "coach", "design", "insights", "tasks", "inbox", "career", "documents", "settings"];
  const custom = data.settings.prefs.customHubs;
  const [hubNameDraft, setHubNameDraft] = useState("");
  const [hubIcon, setHubIcon] = useState("sparkles");
  const [hubColor, setHubColor] = useState("#7a6aa8");
  const [shortcut, setShortcut] = useState({ label: "", url: "", note: "" });
  const [editingNote, setEditingNote] = useState<{ id: string; note: string } | null>(null);

  function pin(id: string) {
    update((draft) => {
      const tabs = draft.settings.prefs.tabs.filter((tab) => tab !== "more" && tab !== "hubs");
      if (tabs.includes(id) && id !== "today") {
        draft.settings.prefs.tabs = [...tabs.filter((tab) => tab !== id), "hubs"];
        return;
      }
      if (tabs.includes(id)) return;
      const withToday = tabs.includes("today") ? tabs : ["today", ...tabs];
      const next = withToday.length >= 4
        ? ["today", ...withToday.filter((tab) => tab !== "today").slice(0, 2), id]
        : [...withToday, id];
      draft.settings.prefs.tabs = [...next, "hubs"];
    });
  }

  return (
    <div className="page-enter">
      <h1 className="font-heading mb-4 text-3xl">Hubs</h1>
      <Card className="mb-4 grid gap-3">
        <h2 className="font-heading text-xl">Pin to the bottom bar</h2>
        <p className="text-sm text-[var(--muted)]">Keep the four places you open most. Today and More stay put. Tap a pinned place again to take it off.</p>
        <div className="flex flex-wrap gap-2">
          {[...links, ...custom.map((hub) => hub.id)].map((id) => (
            <button key={id} className={`tap press rounded-full px-3 py-2 text-sm ${data.settings.prefs.tabs.includes(id) ? "chip-on" : "border border-[var(--line)]"}`} onClick={() => pin(id)}>
              {hubName(data, id)}
            </button>
          ))}
        </div>
      </Card>
      <div className="grid gap-2 md:grid-cols-2">
        {[...links, ...custom.map((hub) => hub.id)].map((id) => {
          const customHub = custom.find((hub) => hub.id === id);
          const Icon = navIcon(id, customHub?.icon);
          return (
            <Link key={id} href={hubHref(id)} className="tap press flex items-center gap-3 rounded-2xl bg-[var(--surface)] px-4 py-3 shadow-[var(--shadow)]">
              <span className="icon-chip" style={customHub ? { background: `color-mix(in srgb, ${customHub.color} 18%, white)`, color: customHub.color } : undefined}><Icon size={18} aria-hidden /></span>
              {hubName(data, id)}
            </Link>
          );
        })}
      </div>
      <Card className="mt-4 grid gap-3">
        <h2 className="font-heading text-xl">Add a hub</h2>
        <div className="flex gap-2">
          <input className={inputClass} placeholder="A name, like Studio" value={hubNameDraft} onChange={(event) => setHubNameDraft(event.target.value)} />
          <Button onClick={() => {
            if (!hubNameDraft.trim()) return;
            const id = `hub-${uid().slice(0, 8)}`;
            update((draft) => {
              draft.settings.prefs.customHubs.push({ id, name: hubNameDraft.trim(), icon: hubIcon, color: hubColor });
              draft.settings.prefs.hubs[id] = { name: hubNameDraft.trim(), icon: hubIcon, image: "", color: hubColor };
            });
            setHubNameDraft("");
          }}>Add</Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {(["sparkles", "heart", "star", "sun"] as const).map((icon) => {
            const Icon = CUSTOM_ICONS[icon];
            return (
              <button key={icon} className={`tap press grid h-11 w-11 place-items-center rounded-2xl ${hubIcon === icon ? "chip-on" : "border border-[var(--line)]"}`} aria-label={icon} onClick={() => setHubIcon(icon)}>
                <Icon size={18} aria-hidden />
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-2">
          {["#2c616d", "#c46b86", "#4f8fb8", "#7a6aa8", "#0abab5", "#d0894a"].map((color) => (
            <button key={color} className="tap h-11 w-11 rounded-full border-2" style={{ background: color, borderColor: hubColor === color ? "var(--ink)" : "transparent" }} aria-label={color} onClick={() => setHubColor(color)} />
          ))}
        </div>
      </Card>
      <Card className="mt-4 grid gap-3">
        <h2 className="font-heading text-xl">Shortcuts elsewhere</h2>
        <p className="text-sm text-[var(--muted)]">Open another app or site, and jot the latest balance or note so you do not have to hunt for it.</p>
        {data.settings.prefs.shortcuts.map((item) => (
          <div key={item.id} className="list-row">
            <a href={item.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{item.label}</span>
              <span className="block text-xs text-[var(--muted)]">{item.note || item.url}</span>
            </a>
            <button className="text-sm text-[var(--brand)]" onClick={() => setEditingNote({ id: item.id, note: item.note })}>Update</button>
          </div>
        ))}
        <input className={inputClass} placeholder="Name" value={shortcut.label} onChange={(event) => setShortcut({ ...shortcut, label: event.target.value })} />
        <input className={inputClass} placeholder="https://…" value={shortcut.url} onChange={(event) => setShortcut({ ...shortcut, url: event.target.value })} />
        <input className={inputClass} placeholder="Latest note or balance" value={shortcut.note} onChange={(event) => setShortcut({ ...shortcut, note: event.target.value })} />
        <Button variant="soft" onClick={() => {
          if (!shortcut.label.trim() || !shortcut.url.startsWith("http")) return;
          update((draft) => {
            draft.settings.prefs.shortcuts.push({ id: uid(), label: shortcut.label.trim(), url: shortcut.url.trim(), icon: "sparkles", color: "#2c616d", note: shortcut.note.trim(), updated_at: nowIso() });
          });
          setShortcut({ label: "", url: "", note: "" });
        }}>Save shortcut</Button>
      </Card>
      <Modal title="Update note" open={Boolean(editingNote)} onClose={() => setEditingNote(null)}>
        <div className="grid gap-3">
          <Field label="Latest balance or note">
            <input className={inputClass} value={editingNote?.note ?? ""} onChange={(event) => setEditingNote((current) => current ? { ...current, note: event.target.value } : current)} />
          </Field>
          <Button onClick={() => {
            if (!editingNote) return;
            update((draft) => {
              const row = draft.settings.prefs.shortcuts.find((entry) => entry.id === editingNote.id);
              if (row) { row.note = editingNote.note; row.updated_at = nowIso(); }
            });
            setEditingNote(null);
          }}>Save note</Button>
        </div>
      </Modal>
    </div>
  );
}
