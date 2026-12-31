"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "./api-client";
import { useLife } from "./store";

/** Whether a helper route is set up on the server. Always no in the demo and when offline. */
export function useReady(path: string, field: "ai" | "ready" = "ai"): boolean {
  const { mode } = useLife();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (mode !== "production") return;
    let alive = true;
    void apiFetch(path).then(async (response) => {
      if (response.ok && alive) setReady(Boolean((await response.json())[field]));
    }).catch(() => undefined);
    return () => { alive = false; };
  }, [field, mode, path]);
  return ready;
}
