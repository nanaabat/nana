"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ECHO_SETUP_V2_VERSION } from "@/lib/echo/echo-setup-v2-version";
import type { OooSessionPayload } from "@/lib/ooo/session";

type UnifiedSetupInfo = {
  version: string;
  filename: string;
  included_hosts: string[];
};

function detectMac(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return /Mac/i.test(ua) && !/Windows/i.test(ua);
}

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

export function EchoUnifiedSetupWizard({ session }: Props) {
  const isMac = useMemo(() => detectMac(), []);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [liveSetup, setLiveSetup] = useState<UnifiedSetupInfo | null>(null);

  useEffect(() => {
    fetch("/api/echo/setup/version", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.version === "string") {
          setLiveSetup(data as UnifiedSetupInfo);
        }
      })
      .catch(() => {});
  }, []);

  const setupFilename = liveSetup?.filename ?? `EchoSetup-v${ECHO_SETUP_V2_VERSION}-all.cmd`;
  const displayVersion = liveSetup?.version ?? ECHO_SETUP_V2_VERSION;
  const includedHosts = liveSetup?.included_hosts ?? ["rhino", "revit", "illustrator"];

  async function downloadEchoSetup() {
    setError(null);
    setLoading(true);
    try {
      await downloadFrom("/api/echo/setup?download=auto", setupFilename);
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Download failed");
    } finally {
      setLoading(false);
    }
  }

  const endpoint = session?.ooo_endpoint ?? "";

  if (isMac) {
    return (
      <Card className="flex max-w-xl flex-col gap-3 border border-[var(--esi-border)] p-6">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--esi-accent)]">
            Install for all CAD apps
          </p>
          <h2 className="mt-1 text-lg font-semibold text-[var(--esi-text)]">
            Unified Echo Setup is Windows-only
          </h2>
          <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
            On macOS, use the Rhino Echo Setup below (downloads a{" "}
            <code className="text-[var(--esi-text)]">.command</code> for Rhino 8). Unified{" "}
            <code className="text-[var(--esi-text)]">.cmd</code> install for all CAD hosts is not
            offered on Mac.
          </p>
        </div>
      </Card>
    );
  }

  return (
    <Card className="flex max-w-xl flex-col gap-4 border-2 border-[var(--esi-accent)]/30 p-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--esi-accent)]">
          Install for all CAD apps
        </p>
        <h2 className="mt-1 text-lg font-semibold text-[var(--esi-text)]">
          Echo Setup for all CAD apps
        </h2>
        <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
          One download authorizes this Windows PC and installs Echo for every CAD app we find that
          has a live lane - currently:{" "}
          <strong className="text-[var(--esi-text)]">{includedHosts.join(", ")}</strong>. Skips apps
          not installed. Per-host setup remains below if you only need one.
        </p>
      </div>

      <p className="rounded-md border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-3 py-2 text-xs text-[var(--esi-text-muted)]">
        Unified setup: <code className="text-[var(--esi-text)]">EchoSetup v{displayVersion}</code>
        {" · "}
        engine <code className="text-[var(--esi-text)]">OOO-ECHO-r1</code>
      </p>

      {endpoint ? (
        <p className="rounded-md bg-[var(--esi-surface-elevated)] px-3 py-2 text-xs text-[var(--esi-text-muted)]">
          Echo cloud: <code className="text-[var(--esi-text)]">{endpoint}</code>
        </p>
      ) : null}

      {error ? (
        <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      ) : null}

      {done ? (
        <p className="rounded-md border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-800">
          Downloaded <code>{setupFilename}</code>. Double-click to authorize and install detected
          hosts.
        </p>
      ) : (
        <Button onClick={downloadEchoSetup} disabled={loading}>
          {loading ? "Preparing download…" : `Download ${setupFilename}`}
        </Button>
      )}
    </Card>
  );
}
