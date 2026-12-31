"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Shell } from "./shell";
import { useLife } from "@/lib/store";
import { createClient } from "@/lib/supabase/client";

export function AppFrame({ children }: { children: React.ReactNode }) {
  const { ready, mode } = useLife();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!ready || mode !== "production") return;
    const supabase = createClient();
    void supabase?.auth.getSession().then(({ data }) => {
      if (!data.session) router.replace(`/sign-in?next=${encodeURIComponent(pathname)}`);
    });
  }, [ready, mode, router, pathname]);

  return <Shell>{children}</Shell>;
}
