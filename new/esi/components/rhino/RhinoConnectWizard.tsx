"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ECHO_SETUP_VERSION } from "@/lib/rhino/echo-setup-version";
import type { OooSessionPayload } from "@/lib/ooo/session";

type EchoSetupVersionInfo = {
  version: string;
  install_method: string;
  filenames: { rhino8: string; rhino7: string };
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

export function RhinoConnectWizard({ session }: Props) {
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rhinoVersion, setRhinoVersion] = useState<"8" | "7">("8");
  const [liveSetup, setLiveSetup] = useState<EchoSetupVersionInfo | null>(null);

  useEffect(() => {
    fetch("/api/rhino/setup/version", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.version === "string") {
          setLiveSetup(data as EchoSetupVersionInfo);
        }
      })
      .catch(() => {});
  }, []);

  const setupFilename =
    rhinoVersion === "8"
      ? liveSetup?.filenames.rhino8 ?? `EchoSetup-v${ECHO_SETUP_VERSION}-rh8.cmd`
      : liveSetup?.filenames.rhino7 ?? `EchoSetup-v${ECHO_SETUP_VERSION}-rh7.cmd`;

  const liveVersion = liveSetup?.version ?? null;
  const displayVersion = liveVersion ?? ECHO_SETUP_VERSION;
  const versionMismatch =
    liveVersion !== null && liveVersion !== ECHO_SETUP_VERSION;

  async function downloadEchoSetup() {
    setError(null);
    setLoading(true);
    try {
      await downloadFrom(
        `/api/rhino/setup?download=auto&version=${rhinoVersion}`,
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
        <h2 className="text-lg font-semibold">Install Echo on this PC</h2>
        <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
          One download, one double-click. Echo authorizes this PC, installs into Rhino, and
          connects to Esi cloud so your timeline syncs across computers.
        </p>
      </div>

      <p className="rounded-md border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-3 py-2 text-xs text-[var(--esi-text-muted)]">
        Setup version:{" "}
        <code className="text-[var(--esi-text)]">EchoSetup v{displayVersion}</code>
        {!liveVersion ? (
          <span className="text-amber-600"> · checking server…</span>
        ) : versionMismatch ? (
          <span className="text-amber-600">
            {" "}
            · page cache v{ECHO_SETUP_VERSION}. Hard-refresh /echo
          </span>
        ) : null}
      </p>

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
          disabled={loading}
        >
          <option value="8">Rhino 8</option>
          <option value="7">Rhino 7</option>
        </select>
      </label>

      <Button variant="primary" onClick={downloadEchoSetup} disabled={loading}>
        {loading ? "Preparing…" : `Download EchoSetup v${displayVersion}`}
      </Button>
      <p className="text-xs text-[var(--esi-text-muted)]">
        Saves as <code className="text-[var(--esi-text)]">{setupFilename}</code>
      </p>

      {done ? (
        <div className="rounded-[var(--esi-workspace-radius-sm,0.55rem)] border border-[var(--esi-border)] bg-[color-mix(in_srgb,var(--esi-text)_6%,transparent)] px-3 py-3 text-sm text-[var(--esi-text)]">
          <p className="font-medium">Run the installer:</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>
              Open your <strong>Downloads</strong> folder
            </li>
            <li>
              Double-click{" "}
              <code className="text-xs">{setupFilename}</code>
            </li>
            <li>
              If Windows says &quot;cannot access&quot;: right-click the{" "}
              <code className="text-xs">.cmd</code> file → <strong>Properties</strong> →
              check <strong>Unblock</strong> → OK, then double-click again
            </li>
            <li>
              Or open Command Prompt, run:{" "}
              <code className="text-xs">
                cd %USERPROFILE%\\Downloads &amp;&amp; {setupFilename}
              </code>
            </li>
            <li>
              Confirm the window title says{" "}
              <strong>Echo Setup v{displayVersion}</strong>. If not, hard-refresh /echo and
              download again
            </li>
            <li>
              Wait until it says <strong>Success</strong>. Rhino opens, installs Echo, then
              closes
            </li>
            <li>
              In Rhino: open a saved <code className="text-xs">.3dm</code> → run{" "}
              <code className="text-xs">OooConnect</code>
            </li>
          </ol>
        </div>
      ) : null}

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <details className="text-xs text-[var(--esi-text-muted)]">
        <summary className="cursor-pointer">Manual install (advanced)</summary>
        <p className="mt-2">
          Open Rhino, open Explorer to{" "}
          <code className="text-xs">%ProgramData%\Esi\Echo</code>, and drag{" "}
          <code className="text-xs">Ooo.Rhino.rhp</code> into the Rhino window (do not
          double-click the file).
        </p>
      </details>

      <p className="text-xs text-[var(--esi-text-muted)]">
        <Link href="/legal/terms#subscription" className="underline">
          Terms &amp; cancellation
        </Link>
        {" · "}
        <Link href="/account/plan" className="underline">
          Billing
        </Link>
      </p>
    </Card>
  );
}
