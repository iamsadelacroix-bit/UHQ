export type InstallGuide = "ios" | "safari-mac" | "chromium" | "other";

export function isStandalone(view?: {
  matchMedia?: (query: string) => { matches: boolean };
  navigator?: { standalone?: boolean };
}): boolean {
  const source = view ?? (typeof window === "undefined" ? {} : {
    matchMedia: (query: string) => window.matchMedia(query),
    navigator: window.navigator as Navigator & { standalone?: boolean },
  });
  const standalone = source.matchMedia?.("(display-mode: standalone)").matches ?? false;
  const overlay = source.matchMedia?.("(display-mode: window-controls-overlay)").matches ?? false;
  return standalone || overlay || Boolean(source.navigator?.standalone);
}

export function installGuide(ua: string, platform: string, maxTouchPoints = 0): InstallGuide {
  const iOS = /iPhone|iPad|iPod/.test(ua) || (platform === "MacIntel" && maxTouchPoints > 1);
  if (iOS) return "ios";
  const safari = /Safari/.test(ua) && !/Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS/.test(ua);
  if (safari && /Mac/.test(platform)) return "safari-mac";
  if (/Chrome|Chromium|Edg/.test(ua)) return "chromium";
  return "other";
}

export function installInstructions(guide: InstallGuide): string[] {
  if (guide === "ios") return ["Open Life HQ in Safari.", "Tap Share.", "Tap Add to Home Screen.", "Tap Add."];
  if (guide === "safari-mac") return ["Open Life HQ in Safari.", "Choose File.", "Choose Add to Dock.", "Click Add."];
  if (guide === "chromium") return ["Use Install Life HQ when the browser offers it.", "Or open the browser menu and choose Install Life HQ, or Install app."];
  return ["Open Life HQ in Chrome, Edge, or Safari.", "On a computer, install it from the browser menu or from File, then Add to Dock in Safari."];
}
