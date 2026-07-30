"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { MIST_SETUP_VERSION } from "@/lib/rhino/mist-setup-version";

type MistSetupVersionInfo = {
  version: string;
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
    <Card className="flex max-w-xl flex-col gap-4 border-2 border-[var(--esi-accent)]/30 p-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--esi-accent)]">
          Mist alone
        </p>
        <h2 className="text-lg font-semibold text-[var(--esi-text)]">Download Mist Setup</h2>
        <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
          One click: CAD auth, Esi for Rhino, and Mist canvas. Echo and Orwrd are optional (add
          later or use OOO Setup for all entitled models). After Connect, pick Mist in the host
          model switcher.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(["8", "7"] as const).map((v) => (
          <button
            key={v}
            type="button"
            className={
              rhinoVersion === v
                ? "rounded-md bg-[var(--esi-accent)] px-3 py-1.5 text-sm text-[var(--esi-on-accent)]"
                : "rounded-md border border-[var(--esi-border-subtle)] px-3 py-1.5 text-sm text-[var(--esi-text)]"
            }
            onClick={() => setRhinoVersion(v)}
          >
            Rhino {v}
          </button>
        ))}
      </div>

      <p className="text-sm text-[var(--esi-text-muted)]">
        Installer: <code className="text-[var(--esi-text)]">{setupFilename}</code>
      </p>

      {error ? (
        <p className="text-sm text-[var(--esi-text)]" role="alert">
          {error}
        </p>
      ) : null}

      {done ? (
        <p className="text-sm text-[var(--esi-text)]">
          Download started. Run the installer, then open Rhino and use{" "}
          <strong>Open canvas</strong> in History.
        </p>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <Button onClick={downloadMistSetup} disabled={loading}>
          {loading
            ? "Preparing…"
            : `Download MistSetup v${liveSetup?.version ?? MIST_SETUP_VERSION}`}
        </Button>
        <Link href="/models/ooo" className="text-sm font-medium text-[var(--esi-accent)] underline">
          Prefer OOO Setup →
        </Link>
      </div>
    </Card>
  );
}
