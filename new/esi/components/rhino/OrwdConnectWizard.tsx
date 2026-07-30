"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ORWD_SETUP_VERSION } from "@/lib/rhino/orwd-setup-version";

type OrwdSetupVersionInfo = {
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

export function OrwdConnectWizard() {
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rhinoVersion, setRhinoVersion] = useState<"8" | "7">("8");
  const [liveSetup, setLiveSetup] = useState<OrwdSetupVersionInfo | null>(null);

  useEffect(() => {
    fetch("/api/rhino/orwd/setup/version", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.version === "string") {
          setLiveSetup(data as OrwdSetupVersionInfo);
        }
      })
      .catch(() => {});
  }, []);

  const setupFilename =
    rhinoVersion === "8"
      ? liveSetup?.filenames.rhino8 ?? `ORWDSetup-v${ORWD_SETUP_VERSION}-rh8.cmd`
      : liveSetup?.filenames.rhino7 ?? `ORWDSetup-v${ORWD_SETUP_VERSION}-rh7.cmd`;

  async function downloadOrwdSetup() {
    setError(null);
    setLoading(true);
    try {
      await downloadFrom(
        `/api/rhino/orwd/setup?download=auto&version=${rhinoVersion}`,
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
          Step 2 · ORWD
        </p>
        <h2 className="text-lg font-semibold">Enable ORWD explore</h2>
        <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
          Forward explore and CAD suggestions. Echo is optional: first-time users can start with
          ORWD alone; add Echo later for warmer patterns from chronicle history.
        </p>
      </div>

      <p className="rounded-md border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-3 py-2 text-xs text-[var(--esi-text-muted)]">
        Recommended (not required):{" "}
        <Link href="/echo?echo=setup" className="underline text-[var(--esi-text)]">
          Echo Setup
        </Link>{" "}
        so ORWD can train on your vault memory.
      </p>

      <p className="rounded-md border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-3 py-2 text-xs text-[var(--esi-text-muted)]">
        OOO model: <code className="text-[var(--esi-text)]">OOO-ORWD-r0</code> · setup{" "}
        <code className="text-[var(--esi-text)]">orwd-setup-r0</code>
      </p>

      <p className="rounded-md border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-3 py-2 text-xs text-[var(--esi-text-muted)]">
        Setup version:{" "}
        <code className="text-[var(--esi-text)]">ORWDSetup v{ORWD_SETUP_VERSION}</code>
      </p>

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

      <Button variant="primary" onClick={downloadOrwdSetup} disabled={loading}>
        {loading ? "Preparing…" : `Download ORWDSetup v${ORWD_SETUP_VERSION}`}
      </Button>
      <p className="text-xs text-[var(--esi-text-muted)]">
        Saves as <code className="text-[var(--esi-text)]">{setupFilename}</code>
      </p>

      {done ? (
        <div className="rounded-md border border-green-800/30 bg-green-950/20 px-3 py-3 text-sm text-green-200">
          <p className="font-medium">Run ORWD Setup:</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>Double-click {setupFilename} in Downloads</li>
            <li>Confirm window title says ORWD Setup v{ORWD_SETUP_VERSION}</li>
            <li>Wait for Success — writes ~/.esi/orwd-setup.json</li>
            <li>
              In Rhino History panel: <strong>New explore</strong> → edit →{" "}
              <strong>Return to main</strong>
            </li>
          </ol>
        </div>
      ) : null}

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <p className="text-xs text-[var(--esi-text-muted)]">
        <Link href="/legal/terms#subscription" className="underline">
          Terms
        </Link>
        {" · ORWD is bundled with Echo — no extra charge at beta"}
      </p>
    </Card>
  );
}

/** @deprecated Use OrwdConnectWizard */
export const ForwardConnectWizard = OrwdConnectWizard;
