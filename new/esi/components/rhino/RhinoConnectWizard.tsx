"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { OooSessionPayload } from "@/lib/ooo/session";

function parseDownloadError(data: Record<string, unknown>, fallback: string): string {
  const msg = data.error ?? data.message;
  if (typeof msg === "string" && msg.trim()) return msg;
  return fallback;
}

async function downloadFrom(url: string, filename: string) {
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    throw new Error(parseDownloadError(data, `Download failed (${res.status})`));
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
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function downloadEchoSetup() {
    setError(null);
    setLoading(true);
    try {
      await downloadFrom("/api/rhino/setup?download=auto", "EchoSetup.cmd");
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Download failed");
    } finally {
      setLoading(false);
    }
  }

  const endpoint = session?.ooo_endpoint ?? "";

  return (
    <Card className="flex max-w-xl flex-col gap-4 p-6">
      <div>
        <h2 className="text-lg font-semibold">Install Echo on this PC</h2>
        <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
          One download, one double-click — Echo authorizes this PC and installs into Rhino
          automatically (like running a setup wizard). Then run{" "}
          <code className="text-xs">OooConnect</code> in Rhino once.
        </p>
      </div>

      {endpoint ? (
        <p className="rounded-md bg-[var(--esi-surface-elevated)] px-3 py-2 text-xs text-[var(--esi-text-muted)]">
          Echo cloud: <code className="text-[var(--esi-text)]">{endpoint}</code>
        </p>
      ) : null}

      <Button variant="primary" onClick={downloadEchoSetup} disabled={loading}>
        {loading ? "Preparing…" : "Download Echo Setup"}
      </Button>

      {done ? (
        <div className="rounded-md border border-green-800/30 bg-green-950/20 px-3 py-3 text-sm text-green-200">
          <p className="font-medium">Run the installer:</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>
              Open your <strong>Downloads</strong> folder
            </li>
            <li>
              Double-click <code className="text-xs">EchoSetup.cmd</code>
            </li>
            <li>Wait until it says Done (Rhino may flash open briefly)</li>
            <li>
              In Rhino: open a saved <code className="text-xs">.3dm</code> → run{" "}
              <code className="text-xs">OooConnect</code>
            </li>
          </ol>
          <p className="mt-2 text-xs text-green-100/80">
            Windows may ask to confirm — Echo Setup is from Esi and only installs the Rhino
            plugin for your account.
          </p>
        </div>
      ) : null}

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <details className="text-xs text-[var(--esi-text-muted)]">
        <summary className="cursor-pointer">Manual install (advanced)</summary>
        <p className="mt-2">
          If auto-setup is blocked, download{" "}
          <a href="/api/rhino/setup?download=config" className="underline">
            config.json
          </a>{" "}
          to <code>%USERPROFILE%\.esi\</code> and{" "}
          <a href="/api/rhino/download?version=8&format=rhp" className="underline">
            Ooo.Rhino.rhp
          </a>{" "}
          (double-click in Rhino).
        </p>
      </details>

      <p className="text-xs text-[var(--esi-text-muted)]">
        <Link href="/legal/terms#subscription" className="underline">
          Terms &amp; cancellation
        </Link>
        {" · "}
        <Link href="/billing" className="underline">
          Billing
        </Link>
      </p>
    </Card>
  );
}
