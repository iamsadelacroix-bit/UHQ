"use client";

import { useEffect, useRef } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (element: HTMLElement, options: { sitekey: string; callback: (token: string) => void; "expired-callback"?: () => void }) => string;
      reset: (id?: string) => void;
    };
  }
}

export function Turnstile({ onToken }: { onToken: (token: string) => void }) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "";
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!siteKey) {
      onToken("");
      return;
    }
    let cancelled = false;
    function render() {
      if (cancelled || !host.current || !window.turnstile) return;
      window.turnstile.render(host.current, {
        sitekey: siteKey,
        callback: (token) => onToken(token),
        "expired-callback": () => onToken(""),
      });
    }
    const existing = document.querySelector("script[data-lifehq-turnstile]");
    if (window.turnstile) render();
    else if (existing) existing.addEventListener("load", render);
    else {
      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.dataset.lifehqTurnstile = "1";
      script.addEventListener("load", render);
      document.head.appendChild(script);
    }
    return () => {
      cancelled = true;
    };
  }, [onToken, siteKey]);

  if (!siteKey) return null;
  return <div ref={host} className="min-h-[65px]" data-turnstile="" />;
}
