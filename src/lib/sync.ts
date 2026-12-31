export type RememberedMode = "demo" | "production" | null;
export type OpenMode = "demo" | "production" | "blocked" | "saved" | "unreachable";

/** Decide what to show. `status` is null when the server could not be reached. */
export function resolveMode(status: { mode?: string } | null, remembered: RememberedMode, hasCopy: boolean): OpenMode {
  if (status?.mode === "demo" || status?.mode === "production" || status?.mode === "blocked") return status.mode;
  if (remembered === "demo") return "demo";
  return hasCopy ? "saved" : "unreachable";
}

/** 2s, 4s, 8s … up to one minute. `attempt` starts at 1. */
export function retryDelay(attempt: number): number {
  return Math.min(60000, 2000 * 2 ** (Math.max(1, attempt) - 1));
}

export function saveMessage({ offline, pending, failed }: { offline: boolean; pending: boolean; failed: boolean }): string | null {
  if (offline && pending) return "You’re offline. Your changes are kept on this device and will sync when you’re back online.";
  if (offline) return "You’re offline. Showing your last saved info.";
  if (failed && pending) return "Your latest changes haven’t reached your account yet. They’re safe on this device, and Life HQ will keep trying.";
  return null;
}
