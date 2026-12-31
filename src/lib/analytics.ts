export const ANALYTICS_CONSENT_KEY = "lifehq.analytics.consent";

export function posthogConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim() && process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim());
}

export function readAnalyticsConsent(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(ANALYTICS_CONSENT_KEY) === "1";
}

export function writeAnalyticsConsent(consent: boolean) {
  window.localStorage.setItem(ANALYTICS_CONSENT_KEY, consent ? "1" : "0");
}
