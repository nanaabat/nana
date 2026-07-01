"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { OooSessionPayload } from "@/lib/ooo/session";

async function downloadFrom(url: string, filename: string) {
  const res = await fetch(url);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.message ?? data.error ?? "Setup failed");
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(objectUrl);
}

type Props = {
  session: OooSessionPayload | null;
};

export function RhinoConnectWizard({ session }: Props) {
  const [loading, setLoading] = useState<"install" | "config" | null>(null);
  const [done, setDone] = useState<"install" | "config" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function setupThisPc() {
    setError(null);
    setLoading("install");
    try {
      await downloadFrom("/api/rhino/setup?download=install", "esi-ooo-setup.ps1");
      setDone("install");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    } finally {
      setLoading(null);
    }
  }

  async function authorizeConfigOnly() {
    setError(null);
    setLoading("config");
    try {
      await downloadFrom("/api/rhino/setup?download=config", "config.json");
      setDone("config");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    } finally {
      setLoading(null);
    }
  }

  const endpoint = session?.ooo_endpoint ?? "";

  return (
    <Card className="flex max-w-xl flex-col gap-4 p-6">
      <h2 className="text-lg font-semibold">Set up this PC</h2>
      <p className="text-sm text-[var(--esi-text-muted)]">
        Paid beta only. Installs OOO for Rhino (7 or 8), writes your Esi credentials, and points Rhino at
        the hosted OOO Core — same timeline as Studio for everyone on your team.
      </p>

      {endpoint && (
        <p className="rounded-md bg-[var(--esi-surface-elevated)] px-3 py-2 text-xs text-[var(--esi-text-muted)]">
          OOO Core: <code className="text-[var(--esi-text)]">{endpoint}</code>
        </p>
      )}

      <ol className="list-decimal space-y-2 pl-5 text-sm text-[var(--esi-text)]">
        <li>
          Click <strong>Set up this PC</strong> and run the downloaded script in PowerShell (right-click →
          Run with PowerShell)
        </li>
        <li>Re-open Rhino if it was running — the script closes it to install the plugin</li>
        <li>
          Open a <strong>saved</strong> .3dm → <code className="text-xs">OooConnect</code>
        </li>
        <li>Model — moments appear on Studio Time Machine (Live · OOO)</li>
      </ol>

      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={setupThisPc} disabled={loading !== null}>
          {loading === "install" ? "Preparing…" : "Set up this PC"}
        </Button>
        <Button variant="secondary" onClick={authorizeConfigOnly} disabled={loading !== null}>
          {loading === "config" ? "Preparing…" : "Re-authorize only"}
        </Button>
      </div>

      {done === "install" && (
        <p className="text-sm text-green-700">
          Downloaded <code className="text-xs">esi-ooo-setup.ps1</code>. Run it in PowerShell, then{" "}
          <code className="text-xs">OooConnect</code> in Rhino on a saved file.
        </p>
      )}
      {done === "config" && (
        <p className="text-sm text-green-700">
          Downloaded <code className="text-xs">config.json</code> — move to{" "}
          <code className="text-xs">%USERPROFILE%\.esi\config.json</code> if you already have the plugin.
        </p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <p className="text-xs text-[var(--esi-text-muted)]">
        Subscription:{" "}
        <Link href="/billing" className="underline">
          Billing
        </Link>
      </p>
    </Card>
  );
}
