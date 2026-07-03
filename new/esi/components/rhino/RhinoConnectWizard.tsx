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
    return "Echo for Rhino is not on the server yet — try again in a few minutes.";
  }
  if (code === "unauthorized") return "Sign in again, then retry.";
  if (code === "session_unavailable") {
    return "Could not verify your subscription — wait a minute and retry.";
  }
  if (code === "beta_access_denied" || code === "subscription_missing") {
    return "Active beta subscription required. See Billing.";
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
      setProgress("Downloading Echo plugin…");
      await downloadFrom(
        `/api/rhino/download?version=${rhinoVersion}&format=rhp`,
        "Ooo.Rhino.rhp",
      );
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
          Two downloads — no scripts. Rhino installs the plugin when you double-click the{" "}
          <code className="text-xs">.rhp</code> file (standard McNeel install).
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
          <p className="font-medium">Finish in Rhino:</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-green-100/90">
            <li>
              Move <code className="text-xs">config.json</code> to{" "}
              <code className="text-xs">{ESI_CONFIG_PATH}</code>
            </li>
            <li>
              Double-click <code className="text-xs">Ooo.Rhino.rhp</code> — Rhino installs Echo
              (same as any Rhino plugin)
            </li>
            <li>
              Open a saved <code className="text-xs">.3dm</code> → run{" "}
              <code className="text-xs">OooConnect</code>
            </li>
          </ol>
        </div>
      ) : (
        <p className="text-xs text-[var(--esi-text-muted)]">
          Paste <code className="text-[var(--esi-text)]">%USERPROFILE%\.esi</code> into File Explorer
          to create the config folder.
        </p>
      )}

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <p className="text-xs text-[var(--esi-text-muted)]">
        Subscription, cancellation, and beta terms:{" "}
        <Link href="/legal/terms#subscription" className="underline">
          Terms of Service
        </Link>
        {" · "}
        <Link href="/billing" className="underline">
          Billing
        </Link>
      </p>
    </Card>
  );
}
