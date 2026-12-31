import { apiSend } from "./api-client";

const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

export type PushState = "on" | "off" | "blocked" | "install" | "unsupported";

export async function pushState(): Promise<PushState> {
  if (typeof window === "undefined") return "unsupported";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    // iPhones only offer notifications once the app is on the Home Screen.
    return /iPhone|iPad/.test(navigator.userAgent) ? "install" : "unsupported";
  }
  if (Notification.permission === "denied") return "blocked";
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  return subscription && Notification.permission === "granted" ? "on" : "off";
}

export function keyBytes(key: string): Uint8Array<ArrayBuffer> {
  const text = atob(key.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(key.length / 4) * 4, "="));
  return Uint8Array.from(text, (letter) => letter.charCodeAt(0));
}

/** Asks permission, signs this phone up, and saves that on the account. Must run straight from a tap. */
export async function turnOnPush(): Promise<PushState> {
  const now = await pushState();
  if (now === "install" || now === "unsupported" || now === "blocked") return now;
  if (!KEY) return "unsupported";
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "blocked" : "off";
  const registration = await navigator.serviceWorker.ready;
  const subscription = (await registration.pushManager.getSubscription())
    ?? (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(KEY) }));
  const saved = await apiSend("/api/push", "POST", subscription.toJSON()).catch(() => null);
  if (!saved?.ok) {
    await subscription.unsubscribe();
    throw new Error("not saved");
  }
  return "on";
}

export async function turnOffPush(): Promise<PushState> {
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  if (subscription) {
    const removed = await apiSend("/api/push", "DELETE", { endpoint: subscription.endpoint }).catch(() => null);
    if (!removed?.ok) throw new Error("not removed");
    await subscription.unsubscribe();
  }
  return "off";
}
