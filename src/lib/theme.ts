import type { DesignSettings } from "./types";

function clamp(value: number) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function parse(hex: string): [number, number, number] {
  const raw = hex.replace("#", "");
  const full = raw.length === 3 ? raw.split("").map((part) => part + part).join("") : raw.padEnd(6, "0");
  return [parseInt(full.slice(0, 2), 16) || 0, parseInt(full.slice(2, 4), 16) || 0, parseInt(full.slice(4, 6), 16) || 0];
}

function toHex(r: number, g: number, b: number) {
  return `#${[r, g, b].map((value) => clamp(value).toString(16).padStart(2, "0")).join("")}`;
}

export function mix(a: string, b: string, amount: number) {
  const [ar, ag, ab] = parse(a);
  const [br, bg, bb] = parse(b);
  return toHex(ar + (br - ar) * amount, ag + (bg - ag) * amount, ab + (bb - ab) * amount);
}

function luminance(hex: string) {
  const [r, g, b] = parse(hex).map((value) => {
    const channel = value / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function scale(hex: string, toward: string) {
  return {
    50: mix(hex, toward, 0.9),
    100: mix(hex, toward, 0.78),
    200: mix(hex, toward, 0.58),
    600: mix(hex, "#000000", 0.08),
    700: hex,
    800: mix(hex, "#000000", 0.28),
  };
}

export function applyDesignVars(root: HTMLElement, design: DesignSettings, mode: "light" | "dark") {
  const dark = mode === "dark";
  const ink = dark ? mix(design.colors.text, "#f4f1ea", 0.86) : design.colors.text;
  const page = dark ? mix(design.colors.background, "#12110e", 0.88) : design.colors.background;
  const surface = dark ? mix(design.colors.surface, "#1c1a17", 0.8) : design.colors.surface;
  const toward = dark ? page : "#ffffff";
  const primary = scale(design.colors.primary, toward);
  const secondary = scale(design.colors.secondary, toward);
  const accent = scale(design.colors.accent, toward);

  root.style.setProperty("--brand", design.colors.primary);
  root.style.setProperty("--sage", design.colors.secondary);
  root.style.setProperty("--teal", design.colors.accent);
  root.style.setProperty("--page", page);
  root.style.setProperty("--ink", ink);
  root.style.setProperty("--surface", surface);
  root.style.setProperty("--surface-2", mix(surface, ink, 0.06));
  root.style.setProperty("--muted", mix(ink, page, 0.38));
  root.style.setProperty("--line", mix(page, ink, 0.12));
  root.style.setProperty("--on-brand", luminance(design.colors.primary) > 0.55 ? ink : "#f7f4ee");
  root.style.setProperty("--page-image", design.cover ? `url(${design.cover})` : "none");
  root.style.setProperty("--radius", `${design.radius}px`);

  for (const [name, palette] of [["primary", primary], ["secondary", secondary], ["accent", accent]] as const) {
    root.style.setProperty(`--${name}-50`, palette[50]);
    root.style.setProperty(`--${name}-100`, palette[100]);
    root.style.setProperty(`--${name}-200`, palette[200]);
    root.style.setProperty(`--${name}-600`, palette[600]);
    root.style.setProperty(`--${name}-700`, palette[700]);
    root.style.setProperty(`--${name}-800`, palette[800]);
  }
  root.style.setProperty("--background-100", mix(page, ink, 0.05));
  root.style.setProperty("--background-200", mix(page, ink, 0.12));
}
