type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

let deferred: PromptEvent | null = null;
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

export function rememberInstallPrompt(event: Event) {
  event.preventDefault();
  deferred = event as PromptEvent;
  notify();
}

export function clearInstallPrompt() {
  deferred = null;
  notify();
}

export function hasInstallPrompt() {
  return Boolean(deferred);
}

export function subscribeInstallPrompt(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function captureInstallPrompt() {
  if (typeof window === "undefined") return () => {};
  const stored = (window as Window & { __lifehqInstall?: PromptEvent }).__lifehqInstall;
  if (stored && !deferred) deferred = stored;
  const onPrompt = (event: Event) => {
    rememberInstallPrompt(event);
    (window as Window & { __lifehqInstall?: PromptEvent }).__lifehqInstall = event as PromptEvent;
  };
  const onInstalled = () => {
    clearInstallPrompt();
    delete (window as Window & { __lifehqInstall?: PromptEvent }).__lifehqInstall;
  };
  window.addEventListener("beforeinstallprompt", onPrompt);
  window.addEventListener("appinstalled", onInstalled);
  return () => {
    window.removeEventListener("beforeinstallprompt", onPrompt);
    window.removeEventListener("appinstalled", onInstalled);
  };
}

export async function runInstallPrompt(): Promise<boolean> {
  const prompt = deferred ?? (typeof window === "undefined" ? null : (window as Window & { __lifehqInstall?: PromptEvent }).__lifehqInstall ?? null);
  if (!prompt) return false;
  await prompt.prompt();
  await prompt.userChoice;
  clearInstallPrompt();
  if (typeof window !== "undefined") delete (window as Window & { __lifehqInstall?: PromptEvent }).__lifehqInstall;
  return true;
}
