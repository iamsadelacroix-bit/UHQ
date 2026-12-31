"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiSend } from "@/lib/api-client";
import { useLife } from "@/lib/store";
import { Button, Card, Modal } from "./ui";

const SCRIPT = "https://cdn.plaid.com/link/v2/stable/link-initialize.js";
const LINK_KEY = "lifehq.plaid.link";
/** Opening Money updates the bank by itself when the last update is older than this. */
const STALE_MS = 6 * 60 * 60 * 1000;

interface Bank {
  id: string;
  name: string;
  needs_login: boolean;
  synced_at: string | null;
}

/** A sign-in that sends the person to the bank's own site comes back here and picks up where it left off. */
function savedLink(): { token: string; bank: string } | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(LINK_KEY) ?? "null");
    return typeof saved?.token === "string" ? { token: saved.token, bank: String(saved.bank ?? "") } : null;
  } catch {
    return null;
  }
}

function lastUpdate(banks: Bank[]): string {
  const times = banks.map((bank) => bank.synced_at).filter((time): time is string => Boolean(time)).sort();
  if (!times.length) return "Not updated yet";
  return `Updated ${new Date(times[0]).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}`;
}

interface PlaidFactory {
  create: (options: {
    token: string;
    receivedRedirectUri?: string;
    onSuccess: (publicToken: string, metadata: { institution?: { name?: string } | null }) => void;
    onExit: (error: { display_message?: string | null } | null) => void;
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
  const { mode, data, offline, refresh } = useLife();
  const [available, setAvailable] = useState(false);
  const [banks, setBanks] = useState<Bank[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [closing, setClosing] = useState<Bank | null>(null);
  const started = useRef(false);
  const timezone = data.settings.prefs.timezone;

  const status = useCallback(async (): Promise<Bank[]> => {
    try {
      const response = await apiSend("/api/plaid", "GET");
      if (!response.ok) return [];
      const body = await response.json();
      setAvailable(Boolean(body.available));
      setBanks(body.banks ?? []);
      return body.banks ?? [];
    } catch {
      return [];
    }
  }, []);

  const sync = useCallback(async (quiet = false) => {
    setBusy(true);
    if (!quiet) setMessage("Updating your bank data…");
    try {
      const response = await apiSend("/api/plaid/sync", "POST", { timezone });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (!quiet) setMessage(body.error ?? "Could not update. Try again soon.");
      } else if (body.failed?.length) setMessage(`Could not update ${body.failed.join(", ")}. Life HQ will try again later.`);
      else if (!body.sign_in?.length && !quiet) setMessage("Up to date. A new bank can take a few minutes to send its history.");
      else if (!quiet) setMessage("");
      await status();
      await refresh();
    } catch {
      if (!quiet) setMessage("Could not update. Check your connection.");
    } finally {
      setBusy(false);
    }
  }, [refresh, status, timezone]);

  const open = useCallback(async (bank = "", returning?: string) => {
    setBusy(true);
    setMessage("");
    try {
      const saved = returning ? savedLink() : null;
      let token = saved?.token ?? "";
      const reopening = saved?.bank ?? bank;
      if (!token) {
        const response = await apiSend("/api/plaid/link-token", "POST", { bank });
        const body = await response.json().catch(() => ({}));
        if (!response.ok) {
          setMessage(body.error ?? "Could not start the bank connection. Try again.");
          setBusy(false);
          return;
        }
        token = String(body.link_token);
        sessionStorage.setItem(LINK_KEY, JSON.stringify({ token, bank }));
      }
      const plaid = await loadPlaid();
      plaid.create({
        token,
        ...(returning ? { receivedRedirectUri: returning } : {}),
        onSuccess: async (publicToken, metadata) => {
          sessionStorage.removeItem(LINK_KEY);
          try {
            // Signing in to a bank again keeps the same connection, so there is nothing new to save.
            if (!reopening) {
              const response = await apiSend("/api/plaid/exchange", "POST", { public_token: publicToken, institution: metadata.institution?.name });
              if (!response.ok) {
                setMessage((await response.json().catch(() => ({}))).error ?? "Could not save the connection. Try again.");
                setBusy(false);
                return;
              }
            }
            await sync();
          } catch {
            setMessage("Could not save the connection. Check your signal and try again.");
            setBusy(false);
          }
        },
        onExit: (error) => {
          sessionStorage.removeItem(LINK_KEY);
          setMessage(error ? error.display_message || "Your bank did not finish connecting. Try again." : "");
          setBusy(false);
        },
      }).open();
    } catch {
      setMessage("Could not start the bank connection. Check your signal and try again.");
      setBusy(false);
    }
  }, [sync]);

  useEffect(() => {
    if (mode !== "production" || offline || started.current) return;
    started.current = true;
    const here = window.location.href;
    void status().then((list) => {
      if (here.includes("oauth_state_id")) {
        window.history.replaceState(null, "", window.location.pathname);
        if (savedLink()) {
          void open("", here);
          return;
        }
      }
      const due = list.some((bank) => !bank.needs_login && (!bank.synced_at || Date.now() - Date.parse(bank.synced_at) > STALE_MS));
      if (due) void sync(true);
    });
  }, [mode, offline, status, open, sync]);

  async function disconnect(bank: Bank) {
    setClosing(null);
    setBusy(true);
    try {
      const response = await apiSend(`/api/plaid?bank=${encodeURIComponent(bank.id)}`, "DELETE");
      setMessage(response.ok ? `${bank.name} is disconnected.` : "Could not disconnect. Try again.");
      await status();
      await refresh();
    } catch {
      setMessage("Could not disconnect. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  if (mode !== "production" || !available) return null;

  return (
    <Card>
      <h2 className="font-heading text-xl">Bank connection</h2>
      <p className="mt-1 text-sm text-[var(--muted)]">
        {banks.length ? `${lastUpdate(banks)}. New activity comes in by itself.` : "Balances and transactions fill in by themselves. You sign in to your bank through Plaid; Life HQ never sees your bank password."}
      </p>
      {banks.length ? (
        <ul className="mt-3 grid gap-2">
          {banks.map((bank) => (
            <li key={bank.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-2">
              <span>
                <span className="block font-semibold">{bank.name}</span>
                {bank.needs_login ? <span className="block text-sm">Your bank wants you to sign in again.</span> : null}
              </span>
              <span className="flex gap-2">
                {bank.needs_login ? <Button disabled={busy || offline} onClick={() => void open(bank.id)}>Sign in again</Button> : null}
                <Button variant="soft" disabled={busy || offline} aria-label={`Disconnect ${bank.name}`} onClick={() => setClosing(bank)}>Disconnect</Button>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {banks.length ? <Button disabled={busy || offline} onClick={() => void sync()}>Update now</Button> : null}
        <Button variant={banks.length ? "soft" : undefined} disabled={busy || offline} onClick={() => void open()}>{banks.length ? "Add another bank" : "Connect your bank"}</Button>
      </div>
      {message ? <p className="mt-2 text-sm" role="status">{message}</p> : null}
      <Modal title={`Disconnect ${closing?.name ?? "bank"}?`} open={Boolean(closing)} onClose={() => setClosing(null)}>
        <p>Its balances are removed from Life HQ. Your past transactions stay.</p>
        <div className="mt-4 flex gap-2">
          <Button onClick={() => closing && void disconnect(closing)}>Disconnect</Button>
          <Button variant="soft" onClick={() => setClosing(null)}>Keep it</Button>
        </div>
      </Modal>
    </Card>
  );
}
