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
  const [loading, setLoading] = useState<"all" | "config" | "plugin" | null>(null);
  const [configDone, setConfigDone] = useState(false);
  const [pluginDone, setPluginDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rhinoVersion, setRhinoVersion] = useState<"8" | "7">("8");

  async function downloadConfig() {
    setError(null);
    setLoading("config");
    try {
      await downloadFrom("/api/rhino/setup?download=config", "config.json");
      setConfigDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Config download failed");
    } finally {
      setLoading(null);
    }
  }

  async function downloadPlugin() {
    setError(null);
    setLoading("plugin");
    try {
      await downloadFrom(
        `/api/rhino/download?version=${rhinoVersion}&format=rhp`,
        "Ooo.Rhino.rhp",
      );
      setPluginDone(true);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Plugin download failed";
      setError(
        `${msg} — you can also try the zip: /api/rhino/download?version=${rhinoVersion}&format=zip`,
      );
    } finally {
      setLoading(null);
    }
  }

  async function downloadAll() {
    setError(null);
    setLoading("all");
    try {
      await downloadFrom("/api/rhino/setup?download=config", "config.json");
      setConfigDone(true);
      await downloadFrom(
        `/api/rhino/download?version=${rhinoVersion}&format=rhp`,
        "Ooo.Rhino.rhp",
      );
      setPluginDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Download failed");
    } finally {
      setLoading(null);
    }
  }

  const endpoint = session?.ooo_endpoint ?? "";
  const allDone = configDone && pluginDone;

  return (
    <Card className="flex max-w-xl flex-col gap-4 p-6">
      <div>
        <h2 className="text-lg font-semibold">Set up Echo (one time per PC)</h2>
        <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
          Download two files, double-click the plugin in Rhino, run{" "}
          <code className="text-xs">OooConnect</code>. No scripts.
        </p>
      </div>

      {endpoint ? (
        <p className="rounded-md bg-[var(--esi-surface-elevated)] px-3 py-2 text-xs text-[var(--esi-text-muted)]">
          Echo cloud: <code className="text-[var(--esi-text)]">{endpoint}</code>
        </p>
      ) : null}

      <label className="text-sm text-[var(--esi-text-muted)]">
        Rhino
        <select
          className="ml-2 rounded border border-[var(--esi-border)] bg-[var(--esi-surface)] px-2 py-1.5 text-sm"
          value={rhinoVersion}
          onChange={(e) => setRhinoVersion(e.target.value as "8" | "7")}
          disabled={loading !== null}
        >
          <option value="8">Rhino 8</option>
          <option value="7">Rhino 7</option>
        </select>
      </label>

      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={downloadAll} disabled={loading !== null}>
          {loading === "all" ? "Downloading…" : "Download both files"}
        </Button>
        <Button variant="secondary" onClick={downloadConfig} disabled={loading !== null}>
          {loading === "config" ? "…" : configDone ? "Config ✓" : "Config only"}
        </Button>
        <Button variant="secondary" onClick={downloadPlugin} disabled={loading !== null}>
          {loading === "plugin" ? "…" : pluginDone ? "Plugin ✓" : "Plugin only"}
        </Button>
      </div>

      {allDone ? (
        <div className="rounded-md border border-green-800/30 bg-green-950/20 px-3 py-3 text-sm text-green-200">
          <p className="font-medium">Finish in Rhino:</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>
              Move <code className="text-xs">config.json</code> →{" "}
              <code className="text-xs">{ESI_CONFIG_PATH}</code>
            </li>
            <li>
              Double-click <code className="text-xs">Ooo.Rhino.rhp</code>
            </li>
            <li>
              Saved <code className="text-xs">.3dm</code> → <code className="text-xs">OooConnect</code>
            </li>
          </ol>
        </div>
      ) : (
        <p className="text-xs text-[var(--esi-text-muted)]">
          Paste <code>%USERPROFILE%\.esi</code> in File Explorer to create the config folder.
          {configDone && !pluginDone ? " Config is done — download the plugin next." : null}
        </p>
      )}

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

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
