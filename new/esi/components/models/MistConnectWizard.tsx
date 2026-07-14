"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { MIST_SETUP_VERSION } from "@/lib/rhino/mist-setup-version";

type MistSetupVersionInfo = {
  version: string;
  prerequisite?: string;
  filenames: { rhino8: string; rhino7: string };
};

async function downloadFrom(url: string, filename: string) {
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const msg = data.error ?? data.message;
    throw new Error(typeof msg === "string" ? msg : `Download failed (${res.status})`);
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(objectUrl);
}

export function MistConnectWizard() {
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rhinoVersion, setRhinoVersion] = useState<"8" | "7">("8");
  const [liveSetup, setLiveSetup] = useState<MistSetupVersionInfo | null>(null);

  useEffect(() => {
    fetch("/api/rhino/mist/setup/version", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.version === "string") {
          setLiveSetup(data as MistSetupVersionInfo);
        }
      })
      .catch(() => {});
  }, []);

  const setupFilename =
    rhinoVersion === "8"
      ? liveSetup?.filenames.rhino8 ?? `MistSetup-v${MIST_SETUP_VERSION}-rh8.cmd`
      : liveSetup?.filenames.rhino7 ?? `MistSetup-v${MIST_SETUP_VERSION}-rh7.cmd`;

  async function downloadMistSetup() {
    setError(null);
    setLoading(true);
    try {
      await downloadFrom(
        `/api/rhino/mist/setup?download=auto&version=${rhinoVersion}`,
        setupFilename,
      );
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Download failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="flex max-w-xl flex-col gap-4 border-[var(--esi-border)] p-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--esi-text-muted)]">
          Step 2 · Mist
        </p>
        <h2 className="text-lg font-semibold">Enable Mist canvas</h2>
        <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
          Shared vault canvas, link parts, and live collab in Rhino. Requires Echo Setup for the
          plugin. Pick Mist solo or a combo (Echo + Mist, Echo + ORWD + Mist, …) in the host model
          switcher after Connect.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={
            rhinoVersion === "8"
              ? "rounded-md bg-[var(--esi-accent)] px-3 py-1.5 text-sm text-[var(--esi-on-accent)]"
              : "rounded-md border border-[var(--esi-border-subtle)] px-3 py-1.5 text-sm text-[var(--esi-text)]"
          }
          onClick={() => setRhinoVersion("8")}
        >
          Rhino 8
        </button>
        <button
          type="button"
          className={
            rhinoVersion === "7"
              ? "rounded-md bg-[var(--esi-accent)] px-3 py-1.5 text-sm text-[var(--esi-on-accent)]"
              : "rounded-md border border-[var(--esi-border-subtle)] px-3 py-1.5 text-sm text-[var(--esi-text)]"
          }
          onClick={() => setRhinoVersion("7")}
        >
          Rhino 7
        </button>
      </div>

      <p className="text-sm text-[var(--esi-text-muted)]">
        Installer:{" "}
        <code className="text-[var(--esi-text)]">{setupFilename}</code>
      </p>

      {error ? (
        <p className="text-sm text-[var(--esi-text)]" role="alert">
          {error}
        </p>
      ) : null}

      {done ? (
        <p className="text-sm text-[var(--esi-text)]">
          Download started. Run the installer, then open Rhino and use{" "}
          <strong>Open canvas</strong> in the OOO History panel.
        </p>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <Button onClick={downloadMistSetup} disabled={loading}>
          {loading ? "Preparing…" : `Download MistSetup v${liveSetup?.version ?? MIST_SETUP_VERSION}`}
        </Button>
        <Link href="/echo?echo=setup" className="text-sm font-medium text-[var(--esi-accent)] underline">
          Echo Setup first →
        </Link>
      </div>
    </Card>
  );
}
