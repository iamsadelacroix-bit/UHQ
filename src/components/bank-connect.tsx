"use client";

import { useCallback, useEffect, useState } from "react";
import { apiSend } from "@/lib/api-client";
import { useLife } from "@/lib/store";
import { Button, Card } from "./ui";

const SCRIPT = "https://cdn.plaid.com/link/v2/stable/link-initialize.js";
const TOKEN_KEY = "lifehq.plaid.link";

interface PlaidFactory {
  create: (options: {
    token: string;
    receivedRedirectUri?: string;
    onSuccess: (publicToken: string, metadata: { institution?: { name?: string } | null }) => void;
    onExit: () => void;
  }) => { open: () => void };
}

declare global {
  interface Window {
    Plaid?: PlaidFactory;
  }
}

function loadPlaid(): Promise<PlaidFactory> {
  if (window.Plaid) return Promise.resolve(window.Plaid);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.onload = () => (window.Plaid ? resolve(window.Plaid) : reject(new Error("Plaid did not load")));
    script.onerror = () => { script.remove(); reject(new Error("Plaid did not load")); };
    document.head.appendChild(script);
  });
}

export function BankConnect() {
  const { mode, data, refresh } = useLife();
  const [available, setAvailable] = useState(false);
  const [banks, setBanks] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const timezone = data.settings.prefs.timezone;

  const status = useCallback(async () => {
    const response = await apiSend("/api/plaid", "GET");
    if (!response.ok) return;
    const body = await response.json();
    setAvailable(Boolean(body.available));
    setBanks(body.banks ?? []);
  }, []);

  const sync = useCallback(async () => {
    setBusy(true);
    setMessage("Updating your bank data…");
    try {
      const response = await apiSend("/api/plaid/sync", "POST", { timezone });
      const body = await response.json();
      if (!response.ok) setMessage(body.error ?? "Could not update.");
      else setMessage(body.ok ? "Up to date. A new bank can take a few minutes to send history, so tap Update again if it looks empty." : `Could not update ${body.failed.join(", ")}.`);
      await refresh();
    } catch {
      setMessage("Could not update. Check your connection.");
    } finally {
      setBusy(false);
    }
  }, [refresh, timezone]);

  const open = useCallback(async (returning?: string) => {
    setBusy(true);
    setMessage("");
    try {
      let token = returning ? sessionStorage.getItem(TOKEN_KEY) : null;
      if (!token) {
        const response = await apiSend("/api/plaid/link-token", "POST", {});
        const body = await response.json();
        if (!response.ok) throw new Error(body.error);
        token = String(body.link_token);
        sessionStorage.setItem(TOKEN_KEY, token);
      }
      const plaid = await loadPlaid();
      plaid.create({
        token,
        ...(returning ? { receivedRedirectUri: returning } : {}),
        onSuccess: async (publicToken, metadata) => {
          const response = await apiSend("/api/plaid/exchange", "POST", { public_token: publicToken, institution: metadata.institution?.name });
          if (!response.ok) {
            setMessage((await response.json()).error ?? "Could not save the connection.");
            return;
          }
          await status();
          await sync();
        },
        onExit: () => setBusy(false),
      }).open();
    } catch {
      setMessage("Could not start the bank connection. Try again.");
      setBusy(false);
    }
  }, [status, sync]);

  useEffect(() => {
    if (mode !== "production") return;
    void status();
    if (window.location.search.includes("oauth_state_id") && sessionStorage.getItem(TOKEN_KEY)) void open(window.location.href);
  }, [mode, status, open]);

  async function disconnect() {
    if (!window.confirm("Disconnect all banks? Their balances are removed; transaction history stays.")) return;
    setBusy(true);
    const response = await apiSend("/api/plaid", "DELETE");
    setMessage(response.ok ? "Disconnected." : "Could not disconnect. Try again.");
    await status();
    await refresh();
    setBusy(false);
  }

  if (mode !== "production" || !available) return null;

  return (
    <Card>
      <h2 className="font-heading text-xl">Bank connection</h2>
      <p className="mt-1 text-sm text-[var(--muted)]">
        {banks.length ? `Connected: ${banks.join(", ")}` : "Balances and transactions fill in by themselves. You sign in to your bank through Plaid; Life HQ never sees your bank password."}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {banks.length ? <Button disabled={busy} onClick={() => void sync()}>Update now</Button> : null}
        <Button variant={banks.length ? "soft" : undefined} disabled={busy} onClick={() => void open()}>{banks.length ? "Add another bank" : "Connect your bank"}</Button>
        {banks.length ? <Button variant="soft" disabled={busy} onClick={() => void disconnect()}>Disconnect</Button> : null}
      </div>
      {message ? <p className="mt-2 text-sm">{message}</p> : null}
    </Card>
  );
}
