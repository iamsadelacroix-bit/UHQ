"use client";

import { useEffect } from "react";
import { posthogConfigured, readAnalyticsConsent, writeAnalyticsConsent } from "@/lib/analytics";

function stripQuery(value: unknown) {
  if (typeof value !== "string") return value;
  return value.split("?")[0];
}

async function startPosthog() {
  if (!posthogConfigured() || !readAnalyticsConsent()) return;
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY!.trim();
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST!.trim();
  const { default: posthog } = await import("posthog-js");
  if (posthog.__loaded) {
    posthog.opt_in_capturing();
    return;
  }
  posthog.init(key, {
    api_host: host,
    autocapture: false,
    capture_pageview: true,
    capture_pageleave: true,
    capture_exceptions: true,
    disable_session_recording: true,
    mask_all_text: true,
    mask_all_element_attributes: true,
    persistence: "localStorage",
    respect_dnt: true,
    cross_subdomain_cookie: false,
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: "*",
    },
    sanitize_properties: (properties) => {
      properties.$current_url = stripQuery(properties.$current_url);
      properties.$referrer = stripQuery(properties.$referrer);
      properties.$initial_current_url = stripQuery(properties.$initial_current_url);
      return properties;
    },
  });
}

export function Analytics() {
  useEffect(() => {
    void startPosthog();
  }, []);
  return null;
}

export async function setAnalyticsConsent(consent: boolean) {
  writeAnalyticsConsent(consent);
  if (!posthogConfigured()) return;
  if (!consent) {
    const { default: posthog } = await import("posthog-js");
    if (posthog.__loaded) posthog.opt_out_capturing();
    return;
  }
  await startPosthog();
}
