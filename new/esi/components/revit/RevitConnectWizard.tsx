"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  REVIT_ECHO_SETUP_VERSION,
  revitEchoSetupFilename,
  revitSetupVersionKey,
  SUPPORTED_REVIT_VERSIONS,
  type SupportedRevitVersion,
} from "@/lib/revit/revit-versions";
import type { OooSessionPayload } from "@/lib/ooo/session";

type RevitSetupVersionInfo = {
  version: string;
  filenames: Partial<Record<`revit${SupportedRevitVersion}`, string>>;
  supported_revit_versions?: SupportedRevitVersion[];
};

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

export function RevitConnectWizard({ session }: Props) {
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revitYear, setRevitYear] = useState<SupportedRevitVersion>("2027");
  const [liveSetup, setLiveSetup] = useState<RevitSetupVersionInfo | null>(null);

  useEffect(() => {
    fetch("/api/revit/setup/version", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.version === "string") {
          setLiveSetup(data as RevitSetupVersionInfo);
        }
      })
      .catch(() => {});
  }, []);

  const setupFilename =
    liveSetup?.filenames?.[revitSetupVersionKey(revitYear)] ??
    revitEchoSetupFilename(revitYear);

  async function downloadEchoSetup() {
    setError(null);
    setLoading(true);
    try {
      await downloadFrom(
        `/api/revit/setup?download=auto&version=${revitYear}`,
        setupFilename,
      );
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
        <h2 className="text-lg font-semibold">Install Echo for Revit</h2>
        <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
          Same Echo cloud and timeline as Rhino — uses shared{" "}
          <code className="text-xs">OOO-ECHO-r1</code> on Render. One authorize step writes{" "}
          <code className="text-xs">~/.esi/config.json</code> for all Echo hosts.
        </p>
      </div>

      {endpoint ? (
        <p className="rounded-md bg-[var(--esi-surface-elevated)] px-3 py-2 text-xs text-[var(--esi-text-muted)]">
          Echo cloud: <code className="text-[var(--esi-text)]">{endpoint}</code>
        </p>
      ) : null}

      <label className="text-sm text-[var(--esi-text-muted)]">
        Revit year
        <select
          className="ml-2 rounded border border-[var(--esi-border)] bg-[var(--esi-surface)] px-2 py-1.5 text-sm"
          value={revitYear}
          onChange={(e) => setRevitYear(e.target.value as SupportedRevitVersion)}
          disabled={loading}
        >
          {[...(liveSetup?.supported_revit_versions ?? SUPPORTED_REVIT_VERSIONS)]
            .reverse()
            .map((year) => (
              <option key={year} value={year}>
                Revit {year}
              </option>
            ))}
        </select>
      </label>

      <Button variant="primary" onClick={downloadEchoSetup} disabled={loading}>
        {loading ? "Preparing…" : `Download EchoSetup Revit v${REVIT_ECHO_SETUP_VERSION}`}
      </Button>
      <p className="text-xs text-[var(--esi-text-muted)]">
        Saves as <code className="text-[var(--esi-text)]">{setupFilename}</code>
      </p>

      {done ? (
        <div className="rounded-md border border-green-800/30 bg-green-950/20 px-3 py-3 text-sm text-green-200">
          <p className="font-medium">Run the installer:</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>Double-click the downloaded <code className="text-xs">.cmd</code> file</li>
            <li>Wait for <strong>Success</strong></li>
            <li>Restart Revit</li>
            <li>
              Open a saved <code className="text-xs">.rvt</code> → <strong>OOO</strong> tab →{" "}
              <strong>Connect</strong>
            </li>
            <li>Open <strong>History</strong> — move elements to grow the timeline</li>
          </ol>
        </div>
      ) : null}

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <p className="text-xs text-[var(--esi-text-muted)]">
        Rhino Echo setup is separate — use the Rhino card above if you use both apps.
      </p>
    </Card>
  );
}
