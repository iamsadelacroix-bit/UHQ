"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Shell } from "./shell";
import { useLife } from "@/lib/store";
import { createClient } from "@/lib/supabase/client";

export function AppFrame({ children }: { children: React.ReactNode }) {
  const { ready, mode, offline } = useLife();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // With no connection the session can't be checked; the copy on this device stays open.
    if (!ready || mode !== "production" || offline || !navigator.onLine) return;
    const supabase = createClient();
    void supabase?.auth.getSession().then(({ data, error }) => {
      if (!data.session && !error) router.replace(`/sign-in?next=${encodeURIComponent(pathname)}`);
    });
  }, [ready, mode, offline, router, pathname]);

  return <Shell>{children}</Shell>;
}
