"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { OooSessionPayload } from "@/lib/ooo/session";

const ESI_CONFIG_DIR = "%USERPROFILE%\\.esi";
const ESI_CONFIG_PATH = `${ESI_CONFIG_DIR}\\config.json`;

async function downloadFrom(url: string, filename: string) {
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.message ?? data.error ?? "Download failed");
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
  const [loading, setLoading] = useState<"config" | "plugin" | null>(null);
  const [done, setDone] = useState<"config" | "plugin" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rhinoVersion, setRhinoVersion] = useState<"8" | "7">("8");

  async function downloadConfig() {
    setError(null);
    setLoading("config");
    try {
      await downloadFrom("/api/rhino/setup?download=config", "config.json");
      setDone("config");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not download config");
    } finally {
      setLoading(null);
    }
  }

  async function downloadPlugin() {
    setError(null);
    setLoading("plugin");
    try {
      await downloadFrom(
        `/api/rhino/download?version=${rhinoVersion}`,
        `rhino${rhinoVersion}.zip`,
      );
      setDone("plugin");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not download Echo for Rhino");
    } finally {
      setLoading(null);
    }
  }

  const endpoint = session?.ooo_endpoint ?? "";

  return (
    <Card className="flex max-w-xl flex-col gap-5 p-6">
      <div>
        <h2 className="text-lg font-semibold">Set up Echo on this PC</h2>
        <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
          No PowerShell scripts — just two normal downloads and Rhino&apos;s built-in plugin installer.
          Echo links this computer to your timeline in Time Machine.
        </p>
      </div>

      {endpoint ? (
        <p className="rounded-md bg-[var(--esi-surface-elevated)] px-3 py-2 text-xs text-[var(--esi-text-muted)]">
          Echo cloud: <code className="text-[var(--esi-text)]">{endpoint}</code>
        </p>
      ) : null}

      <ol className="space-y-5 text-sm text-[var(--esi-text)]">
        <li className="flex flex-col gap-2">
          <strong>1. Authorize this PC</strong>
          <p className="text-[var(--esi-text-muted)]">
            Download <code className="text-xs">config.json</code>, then move it to:
          </p>
          <code className="block rounded-md bg-[var(--esi-surface-elevated)] px-3 py-2 text-xs">
            {ESI_CONFIG_PATH}
          </code>
          <p className="text-xs text-[var(--esi-text-muted)]">
            Create the <code>.esi</code> folder if it doesn&apos;t exist (File Explorer → paste path in
            the address bar).
          </p>
          <Button variant="primary" onClick={downloadConfig} disabled={loading !== null}>
            {loading === "config" ? "Preparing…" : "Download config.json"}
          </Button>
          {done === "config" ? (
            <p className="text-sm text-green-700">
              Saved — move <code className="text-xs">config.json</code> into{" "}
              <code className="text-xs">{ESI_CONFIG_DIR}</code> before opening Rhino.
            </p>
          ) : null}
        </li>

        <li className="flex flex-col gap-2">
          <strong>2. Install Echo in Rhino</strong>
          <p className="text-[var(--esi-text-muted)]">
            Download the plugin zip for your Rhino version, extract it, then double-click{" "}
            <code className="text-xs">Ooo.Rhino.rhp</code> (or use Rhino → Tools → Plug-in Manager →
            Install).
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs text-[var(--esi-text-muted)]">
              Rhino version
              <select
                className="ml-2 rounded border border-[var(--esi-border)] bg-[var(--esi-surface)] px-2 py-1 text-sm text-[var(--esi-text)]"
                value={rhinoVersion}
                onChange={(e) => setRhinoVersion(e.target.value as "8" | "7")}
                disabled={loading !== null}
              >
                <option value="8">Rhino 8</option>
                <option value="7">Rhino 7</option>
              </select>
            </label>
            <Button variant="secondary" onClick={downloadPlugin} disabled={loading !== null}>
              {loading === "plugin" ? "Preparing…" : `Download Echo for Rhino ${rhinoVersion}`}
            </Button>
          </div>
          {done === "plugin" ? (
            <p className="text-sm text-green-700">
              Extract the zip, then install <code className="text-xs">Ooo.Rhino.rhp</code>. Restart
              Rhino if it was open.
            </p>
          ) : null}
        </li>

        <li className="flex flex-col gap-1">
          <strong>3. Connect in Rhino</strong>
          <p className="text-[var(--esi-text-muted)]">
            Open a <strong>saved</strong> <code className="text-xs">.3dm</code> file, then run{" "}
            <code className="text-xs">OooConnect</code>. Moments appear in Time Machine (Live · OOO).
          </p>
        </li>
      </ol>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <details className="text-xs text-[var(--esi-text-muted)]">
        <summary className="cursor-pointer">Troubleshooting</summary>
        <ul className="mt-2 list-disc space-y-1 pl-4">
          <li>
            <strong>Download failed / sign in again</strong> — refresh this page while signed in, then
            retry.
          </li>
          <li>
            <strong>Plugin not published</strong> — Echo for Rhino may still be building; try again in
            a few minutes or contact support.
          </li>
          <li>
            <strong>OooConnect says not authorized</strong> — confirm{" "}
            <code>{ESI_CONFIG_PATH}</code> exists and contains your token.
          </li>
          <li>Rhino 6 is not supported — use Rhino 7 or 8 on Windows.</li>
        </ul>
      </details>

      <p className="text-xs text-[var(--esi-text-muted)]">
        Subscription:{" "}
        <Link href="/billing" className="underline">
          Billing
        </Link>
      </p>
    </Card>
  );
}
