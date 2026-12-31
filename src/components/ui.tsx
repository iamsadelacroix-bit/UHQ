"use client";

import { Pencil, Sparkles, X, type LucideIcon } from "lucide-react";
import { createContext, useContext, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";

export const PageEditContext = createContext<{ editing: boolean; setEditing: (value: boolean | ((current: boolean) => boolean)) => void } | null>(null);

export function Card({ children, className = "", style, onTouchStart, onTouchEnd }: { children: React.ReactNode; className?: string; style?: React.CSSProperties; onTouchStart?: React.TouchEventHandler<HTMLElement>; onTouchEnd?: React.TouchEventHandler<HTMLElement> }) {
  return (
    <section className={`life-card rise ${className}`} style={style} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      {children}
    </section>
  );
}

export function Button({
  children,
  onClick,
  type = "button",
  variant = "primary",
  disabled,
  className = "",
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" | "soft" }) {
  const styles = {
    primary: "btn-primary",
    ghost: "bg-transparent border border-[var(--line)] text-[var(--ink)]",
    danger: "bg-[var(--danger)] text-white",
    soft: "bg-[var(--primary-50)] text-[var(--primary-800)]",
  }[variant];
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`tap press inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-2 text-sm font-medium disabled:opacity-50 ${styles} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="grid gap-1 text-sm">
      <span className="font-medium text-[var(--muted)]">{label}</span>
      {children}
    </label>
  );
}

export const inputClass =
  "tap w-full rounded-2xl border border-[var(--line)] bg-[var(--page)] px-3 py-2 text-[var(--ink)]";

export function Empty({ title, action, icon: Icon = Sparkles }: { title: string; action?: React.ReactNode; icon?: LucideIcon }) {
  return (
    <Card className="empty-state text-center">
      <span className="empty-mark" aria-hidden>
        <Icon size={22} />
      </span>
      <p className="empty-copy">{title}</p>
      {action ? <div className="mt-3 flex justify-center">{action}</div> : null}
    </Card>
  );
}

export function Banner({ children, tone = "info" }: { children: React.ReactNode; tone?: "info" | "warn" | "demo" }) {
  const bg = tone === "demo" ? "var(--secondary-100)" : tone === "warn" ? "var(--background-200)" : "var(--primary-50)";
  const color = tone === "demo" ? "var(--secondary-800)" : "var(--ink)";
  return (
    <div className="rounded-2xl px-3 py-2 text-sm" style={{ background: bg, color }} role="status">
      {children}
    </div>
  );
}

export function Modal({
  title,
  open,
  onClose,
  tapOutside = false,
  children,
}: {
  title: string;
  open: boolean;
  onClose: () => void;
  /** Close when the dimmed area is tapped. Leave off for forms, so a stray tap can't lose typing. */
  tapOutside?: boolean;
  children: React.ReactNode;
}) {
  const sheet = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    // A field with autoFocus keeps the focus; otherwise the sheet itself takes it.
    if (!sheet.current?.contains(document.activeElement)) sheet.current?.focus({ preventScroll: true });
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      before?.focus?.({ preventScroll: true });
    };
  }, [open]);
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[color-mix(in_srgb,var(--primary-900)_28%,transparent)] p-0 sm:items-center sm:p-3" role="dialog" aria-modal="true" aria-label={title} onClick={(event) => { if (tapOutside && event.target === event.currentTarget) onClose(); }}>
      <div ref={sheet} tabIndex={-1} className="sheet-in outline-none max-h-[min(90dvh,100%)] w-full max-w-lg overflow-auto rounded-t-[28px] bg-[var(--surface)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl sm:rounded-[28px]">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[var(--line)] sm:hidden" aria-hidden />
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-heading text-2xl">{title}</h2>
          <button className="tap rounded-full p-2" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function Progress({ value }: { value: number }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="h-2 overflow-hidden rounded-full bg-[var(--background-200)]" aria-hidden>
      <div className="h-full rounded-full bg-[var(--secondary-600)] transition-[width] duration-500" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Ring({ value, size = 64, label }: { value: number; size?: number; label?: string }) {
  const pct = Math.max(0, Math.min(100, value));
  const radius = 16;
  const circ = 2 * Math.PI * radius;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" role="img" aria-label={label ?? `${Math.round(pct)} percent`}>
      <circle cx="20" cy="20" r={radius} fill="none" stroke="var(--background-200)" strokeWidth="4" />
      <circle
        className="ring-fill"
        cx="20"
        cy="20"
        r={radius}
        fill="none"
        stroke="var(--brand)"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={circ - (pct / 100) * circ}
        transform="rotate(-90 20 20)"
      />
    </svg>
  );
}

export function Pill({ children, tone = "brand" }: { children: React.ReactNode; tone?: "brand" | "soft" | "warn" }) {
  const style = tone === "warn"
    ? { background: "color-mix(in srgb, var(--warn) 16%, var(--surface))", color: "var(--warn)" }
    : tone === "soft"
      ? { background: "var(--secondary-50)", color: "var(--secondary-800)" }
      : undefined;
  return <span className="pill" style={style}>{children}</span>;
}

export function ListRow({
  icon,
  title,
  meta,
  trailing,
  onClick,
}: {
  icon?: React.ReactNode;
  title: React.ReactNode;
  meta?: React.ReactNode;
  trailing?: React.ReactNode;
  onClick?: () => void;
}) {
  const inner = (
    <>
      {icon ? <span className="icon-chip shrink-0">{icon}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{title}</span>
        {meta ? <span className="mt-0.5 block truncate text-xs text-[var(--muted)]">{meta}</span> : null}
      </span>
      {trailing}
    </>
  );
  if (onClick) return <button className="list-row press w-full text-left" onClick={onClick}>{inner}</button>;
  return <div className="list-row">{inner}</div>;
}

export function ChipNav({
  items,
  current,
}: {
  items: { id: string; label: string; href: string }[];
  current: string;
}) {
  return (
    <div className="mb-4 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none]">
      {items.map((item) => (
        <a
          key={item.id}
          href={item.href}
          className={`tap press shrink-0 rounded-full px-3 py-2 text-sm font-medium ${current === item.id ? "chip-on" : "border border-[var(--line)] bg-[var(--surface)]"}`}
        >
          {item.label}
        </a>
      ))}
    </div>
  );
}

export function PageTitle({ title, subtitle, action, kicker }: { title: string; subtitle?: string; action?: React.ReactNode; kicker?: string }) {
  const edit = useContext(PageEditContext);
  return (
    <header className="screen-header mb-4">
      <div className="screen-header-row">
        {kicker ? <p className="screen-kicker">{kicker}</p> : <span />}
        <div className="header-actions">
          {action}
          {edit ? (
            <button className="icon-btn" aria-label={edit.editing ? "Stop editing" : "Edit layout"} onClick={() => edit.setEditing((value) => !value)}>
              {edit.editing ? <X size={16} /> : <Pencil size={16} />}
            </button>
          ) : null}
        </div>
      </div>
      <h1 className="screen-title">{title}</h1>
      {subtitle ? <p className="screen-subtitle">{subtitle}</p> : null}
    </header>
  );
}

export function Tabs({
  items,
  value,
  onChange,
}: {
  items: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
      {items.map((item) => (
        <button
          key={item.id}
          className={`tap press shrink-0 rounded-full px-3 py-2 text-sm font-medium ${value === item.id ? "chip-on" : "bg-[var(--surface)] border border-[var(--line)]"}`}
          onClick={() => onChange(item.id)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function Celebrate({ show, text }: { show: boolean; text: string }) {
  if (!show) return null;
  return (
    <div className="celebrate pointer-events-none fixed inset-x-0 top-6 z-50 flex justify-center px-4" role="status">
      <div className="relative rounded-full bg-[var(--brand)] px-4 py-2 text-sm font-medium text-[var(--on-brand)] shadow-lg">
        <span className="spark spark-a" aria-hidden />
        <span className="spark spark-b" aria-hidden />
        <span className="spark spark-c" aria-hidden />
        {text}
      </div>
    </div>
  );
}

/** The row of pages inside a hub. The current one is always scrolled into view. */
export function SegNav({ items, current }: { items: { id: string; label: string }[]; current: string }) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const center = () => {
      const box = row.current;
      const active = box?.querySelector<HTMLElement>(".active");
      if (box && active) box.scrollLeft += active.getBoundingClientRect().left - box.getBoundingClientRect().left - (box.clientWidth - active.offsetWidth) / 2;
    };
    center();
    void document.fonts?.ready.then(center);
  }, [current]);
  return (
    <div ref={row} className="seg-tabs mb-4">
      {items.map((item) => (
        <Link key={item.id} href={item.id} aria-current={current === item.id ? "page" : undefined} className={`seg-tab ${current === item.id ? "active" : ""}`}>{item.label}</Link>
      ))}
    </div>
  );
}
