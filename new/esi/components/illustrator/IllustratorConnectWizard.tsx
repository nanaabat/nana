"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ILLUSTRATOR_ECHO_SETUP_VERSION } from "@/lib/illustrator/echo-setup-version";
import type { OooSessionPayload } from "@/lib/ooo/session";

type IllustratorSetupVersionInfo = {
  version: string;
  filename: string;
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

export function IllustratorConnectWizard({ session }: Props) {
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [liveSetup, setLiveSetup] = useState<IllustratorSetupVersionInfo | null>(null);

  useEffect(() => {
    fetch("/api/illustrator/setup/version", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.version === "string") {
          setLiveSetup(data as IllustratorSetupVersionInfo);
        }
      })
      .catch(() => {});
  }, []);

  const setupFilename =
    liveSetup?.filename ?? `EchoSetup-Illustrator-v${ILLUSTRATOR_ECHO_SETUP_VERSION}.cmd`;
  const displayVersion = liveSetup?.version ?? ILLUSTRATOR_ECHO_SETUP_VERSION;

  async function downloadEchoSetup() {
    setError(null);
    setLoading(true);
    try {
      await downloadFrom("/api/illustrator/setup?download=auto", setupFilename);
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
        <h2 className="text-lg font-semibold">Install Echo for Illustrator</h2>
        <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
          Same Echo cloud and timeline as Rhino — uses shared{" "}
          <code className="text-xs">OOO-ECHO-r1</code> on Render. Authorize once; setup installs
          via Adobe UPIA when Creative Cloud is present (dev sideload fallback otherwise).
        </p>
      </div>

      <p className="rounded-md border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-3 py-2 text-xs text-[var(--esi-text-muted)]">
        Setup version:{" "}
        <code className="text-[var(--esi-text)]">EchoSetup Illustrator v{displayVersion}</code>
      </p>

      {endpoint ? (
        <p className="rounded-md bg-[var(--esi-surface-elevated)] px-3 py-2 text-xs text-[var(--esi-text-muted)]">
          Echo cloud: <code className="text-[var(--esi-text)]">{endpoint}</code>
        </p>
      ) : null}

      <ol className="list-decimal space-y-1 pl-5 text-sm text-[var(--esi-text-muted)]">
        <li>Download and run the setup file on this PC.</li>
        <li>Restart Illustrator if setup used UPIA (plugin appears under Plugins).</li>
        <li>
          If UPIA was unavailable: <strong>Plugins → Development → Load plugin</strong> →{" "}
          <code className="text-xs">~/.esi/echo-illustrator</code>
        </li>
        <li>Open a saved <code className="text-xs">.ai</code> file and Connect in OOO History.</li>
      </ol>

      {error ? (
        <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      ) : null}

      {done ? (
        <p className="rounded-md border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-800">
          Downloaded <code>{setupFilename}</code>. Run it, then restart Illustrator and open OOO
          History.
        </p>
      ) : (
        <Button onClick={downloadEchoSetup} disabled={loading}>
          {loading ? "Preparing download…" : `Download ${setupFilename}`}
        </Button>
      )}
    </Card>
  );
}
