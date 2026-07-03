"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { OooSessionPayload } from "@/lib/ooo/session";

const ESI_CONFIG_PATH = "%USERPROFILE%\\.esi\\config.json";

function parseDownloadError(data: Record<string, unknown>, fallback: string): string {
  const msg = data.error ?? data.message;
  if (typeof msg === "string" && msg.trim()) return msg;
  const code = data.code;
  if (code === "plugin_not_published") {
    return "Echo for Rhino is not published on this server yet — try again in a few minutes.";
  }
  if (code === "unauthorized") return "Sign in again, then retry.";
  if (code === "beta_access_denied" || code === "subscription_missing") {
    return "Active beta subscription required. Check Billing.";
  }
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
  const [progress, setProgress] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rhinoVersion, setRhinoVersion] = useState<"8" | "7">("8");

  async function downloadSetupFiles() {
    setError(null);
    setDone(false);
    setLoading(true);
    try {
      setProgress("Downloading config.json…");
      await downloadFrom("/api/rhino/setup?download=config", "config.json");
      setProgress(`Downloading Echo for Rhino ${rhinoVersion}…`);
      await downloadFrom(`/api/rhino/download?version=${rhinoVersion}`, `rhino${rhinoVersion}.zip`);
      setProgress(null);
      setDone(true);
    } catch (e) {
      setProgress(null);
      setError(e instanceof Error ? e.message : "Download failed");
    } finally {
      setLoading(false);
    }
  }

  const endpoint = session?.ooo_endpoint ?? "";

  return (
    <Card className="flex max-w-xl flex-col gap-4 p-6">
      <div>
        <h2 className="text-lg font-semibold">Set up Echo (one time per PC)</h2>
        <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
          Two downloads, then one command in Rhino. No scripts to run.
        </p>
      </div>

      {endpoint ? (
        <p className="rounded-md bg-[var(--esi-surface-elevated)] px-3 py-2 text-xs text-[var(--esi-text-muted)]">
          Echo cloud: <code className="text-[var(--esi-text)]">{endpoint}</code>
        </p>
      ) : null}

      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm text-[var(--esi-text-muted)]">
          Rhino
          <select
            className="ml-2 rounded border border-[var(--esi-border)] bg-[var(--esi-surface)] px-2 py-1.5 text-sm"
            value={rhinoVersion}
            onChange={(e) => setRhinoVersion(e.target.value as "8" | "7")}
            disabled={loading}
          >
            <option value="8">Rhino 8</option>
            <option value="7">Rhino 7</option>
          </select>
        </label>
        <Button variant="primary" onClick={downloadSetupFiles} disabled={loading}>
          {loading ? "Downloading…" : "Download setup files"}
        </Button>
      </div>

      {progress ? <p className="text-sm text-[var(--esi-text-muted)]">{progress}</p> : null}

      {done ? (
        <div className="rounded-md border border-green-800/30 bg-green-950/20 px-3 py-3 text-sm text-green-200">
          <p className="font-medium">Files downloaded — finish in Rhino:</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-green-100/90">
            <li>
              Move <code className="text-xs">config.json</code> to{" "}
              <code className="text-xs">{ESI_CONFIG_PATH}</code>
            </li>
            <li>
              Unzip <code className="text-xs">rhino{rhinoVersion}.zip</code> → double-click{" "}
              <code className="text-xs">Ooo.Rhino.rhp</code>
            </li>
            <li>
              Open a saved <code className="text-xs">.3dm</code> → run{" "}
              <code className="text-xs">OooConnect</code>
            </li>
          </ol>
        </div>
      ) : (
        <p className="text-xs text-[var(--esi-text-muted)]">
          The button downloads both files. Paste{" "}
          <code className="text-[var(--esi-text)]">%USERPROFILE%\.esi</code> into File Explorer to
          create the folder.
        </p>
      )}

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <details className="text-sm text-[var(--esi-text-muted)]">
        <summary className="cursor-pointer font-medium text-[var(--esi-text)]">
          When you cancel your subscription
        </summary>
        <ul className="mt-2 list-disc space-y-2 pl-4">
          <li>
            Cancel anytime from{" "}
            <Link href="/billing" className="underline">
              Billing
            </Link>{" "}
            → <strong>Manage billing</strong> (Stripe).
          </li>
          <li>
            Echo in Rhino <strong>disconnects within ~15 minutes</strong> and won&apos;t reconnect
            until you resubscribe.
          </li>
          <li>New plugin downloads and cloud sync are blocked; your existing timeline data stays on Esi.</li>
          <li>
            Optional cleanup on this PC: delete{" "}
            <code className="text-xs">{ESI_CONFIG_PATH}</code> and remove the plugin in Rhino →
            Tools → Plug-in Manager.
          </li>
        </ul>
      </details>

      <p className="text-xs text-[var(--esi-text-muted)]">
        <Link href="/billing" className="underline">
          Billing &amp; cancellation
        </Link>
      </p>
    </Card>
  );
}
