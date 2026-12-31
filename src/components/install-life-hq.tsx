"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { installGuide, installInstructions, isStandalone } from "@/lib/install";
import { captureInstallPrompt, hasInstallPrompt, runInstallPrompt, subscribeInstallPrompt } from "@/lib/install-prompt";
import { Button, Modal } from "./ui";

export function InstallLifeHQ({ compact = false, onDone }: { compact?: boolean; onDone?: () => void }) {
  const standalone = useSyncExternalStore(() => () => {}, () => isStandalone(), () => false);
  const ready = useSyncExternalStore(subscribeInstallPrompt, hasInstallPrompt, () => false);
  const [open, setOpen] = useState(false);
  const guide = typeof navigator === "undefined" ? "other" : installGuide(navigator.userAgent, navigator.platform, navigator.maxTouchPoints);

  useEffect(() => captureInstallPrompt(), []);

  if (standalone) return null;

  async function install() {
    if (await runInstallPrompt()) {
      onDone?.();
      return;
    }
    setOpen(true);
  }

  return (
    <>
      <button
        type="button"
        className={compact ? "font-medium text-[var(--brand)]" : "tap press inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--brand)] px-4 py-2 text-sm font-medium text-white"}
        onClick={() => void install()}
      >
        Install Life HQ
      </button>
      <Modal title="Install Life HQ" open={open} onClose={() => { setOpen(false); onDone?.(); }}>
        <ol className="grid list-decimal gap-2 pl-5 text-sm">
          {installInstructions(ready ? "chromium" : guide).map((step) => <li key={step}>{step}</li>)}
        </ol>
        <div className="mt-4"><Button onClick={() => { setOpen(false); onDone?.(); }}>Done</Button></div>
      </Modal>
    </>
  );
}
