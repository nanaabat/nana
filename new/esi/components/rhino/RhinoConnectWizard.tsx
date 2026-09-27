"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  ECHO_SETUP_VERSION,
  echoSetupFilename,
  echoSetupFilenameMac,
} from "@/lib/rhino/echo-setup-version";
import { DOUD_WINDOWS_MIC_SETUP_NOTE } from "@/lib/echo/doud-mic-windows-hint";
import type { OooSessionPayload } from "@/lib/ooo/session";

type EchoSetupVersionInfo = {
  version: string;
  install_method: string;
  filenames: { rhino8: string; rhino7: string; rhino8Mac?: string };
};

function detectMac(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  // GosCliDownloadExperience pattern: Mac/Linux/X11, not Windows.
  // Echo Mac channel is Apple only (Rhino 8).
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

export function RhinoConnectWizard({ session }: Props) {
  const isMac = useMemo(() => detectMac(), []);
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

  useEffect(() => {
    if (isMac && rhinoVersion !== "8") {
      setRhinoVersion("8");
    }
  }, [isMac, rhinoVersion]);

  const setupFilename = isMac
    ? liveSetup?.filenames.rhino8Mac ?? echoSetupFilenameMac()
    : rhinoVersion === "8"
      ? liveSetup?.filenames.rhino8 ?? echoSetupFilename("8")
      : liveSetup?.filenames.rhino7 ?? echoSetupFilename("7");

  const liveVersion = liveSetup?.version ?? null;
  const displayVersion = liveVersion ?? ECHO_SETUP_VERSION;
  const versionMismatch =
    liveVersion !== null && liveVersion !== ECHO_SETUP_VERSION;

  const doudFilename = isMac
    ? echoSetupFilenameMac("voice")
    : echoSetupFilename(rhinoVersion, "voice");
  const doudOpen = session?.hey_dood?.teacher_enabled === true;

  async function downloadEchoSetup(buddy: "quiet" | "voice" = "quiet") {
    setError(null);
    setLoading(true);
    try {
      const platformQs = isMac ? "&platform=mac" : "";
      const buddyQs = buddy === "voice" ? "&buddy=voice" : "";
      const version = isMac ? "8" : rhinoVersion;
      await downloadFrom(
        `/api/rhino/setup?download=auto&version=${version}${platformQs}${buddyQs}`,
        buddy === "voice" ? doudFilename : setupFilename,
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
        <h2 className="text-lg font-semibold">
          {isMac ? "Install Doud on this Mac" : "Install Doud on this PC"}
        </h2>
        <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
          {isMac
            ? "One download, one double-click. DoodSetup authorizes this Mac, installs the Rhino 8 plugin, and connects to Esi cloud so your timeline syncs across computers."
            : "One download, one double-click. DoodSetup authorizes this PC, installs into Rhino, and connects to Esi cloud so your timeline syncs across computers."}
        </p>
      </div>

      <p className="rounded-md border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-3 py-2 text-xs text-[var(--esi-text-muted)]">
        Setup version:{" "}
        <code className="text-[var(--esi-text)]">DoodSetup v{displayVersion}</code>
        {isMac ? (
          <span className="text-[var(--esi-text-muted)]"> · macOS · Rhino 8</span>
        ) : null}
        {!liveVersion ? (
          <span className="text-amber-600"> · checking server…</span>
        ) : versionMismatch ? (
          <span className="text-amber-600">
            {" "}
            · page cache v{ECHO_SETUP_VERSION} - hard-refresh /echo
          </span>
        ) : null}
      </p>

      {endpoint ? (
        <p className="rounded-md bg-[var(--esi-surface-elevated)] px-3 py-2 text-xs text-[var(--esi-text-muted)]">
          Echo cloud: <code className="text-[var(--esi-text)]">{endpoint}</code>
        </p>
      ) : null}

      {isMac ? (
        <p className="text-sm text-[var(--esi-text-muted)]">
          Rhino{" "}
          <strong className="text-[var(--esi-text)]">8</strong>
          <span className="ml-2 text-xs">(macOS supports Rhino 8 only)</span>
        </p>
      ) : (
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
      )}

      <Button variant="primary" onClick={() => downloadEchoSetup("quiet")} disabled={loading}>
        {loading ? "Preparing…" : `Download DoodSetup v${displayVersion}`}
      </Button>
      <p className="text-xs text-[var(--esi-text-muted)]">
        Saves as <code className="text-[var(--esi-text)]">{setupFilename}</code>
        {isMac ? " (never a Windows .cmd on Mac)" : null}
      </p>

      {doudOpen ? (
        <div className="rounded-md border border-[var(--esi-border-subtle)] bg-[var(--esi-surface)] p-3">
          <p className="text-sm text-[var(--esi-text)]">
            <strong>Doud voice</strong> (test build). Same adapter, plus the voice buddy: say{" "}
            <em>hey doud</em>, <em>doud</em>, or <em>dude</em> inside Rhino. Doud points at the
            control you need, runs Connect or Seal when you name them, and hands the pen back and
            forth with <em>dude, my turn</em> / <em>dude, your turn</em>. It never changes your
            geometry.
          </p>
          <Button
            variant="secondary"
            className="mt-2"
            onClick={() => downloadEchoSetup("voice")}
            disabled={loading}
          >
            {loading ? "Preparing…" : `Download Doud voice v${displayVersion}`}
          </Button>
          <p className="mt-1 text-xs text-[var(--esi-text-muted)]">
            Saves as <code className="text-[var(--esi-text)]">{doudFilename}</code>. Run the plain
            DoodSetup again to turn Doud off.
          </p>
          {!isMac ? (
            <p className="mt-2 text-xs text-[var(--esi-text-muted)]">{DOUD_WINDOWS_MIC_SETUP_NOTE}</p>
          ) : null}
        </div>
      ) : null}

      {done ? (
        <div className="rounded-md border border-green-800/30 bg-green-950/20 px-3 py-3 text-sm text-green-200">
          <p className="font-medium">Run the installer:</p>
          {isMac ? (
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>
                Open your <strong>Downloads</strong> folder
              </li>
              <li>
                Right-click{" "}
                <code className="text-xs">{setupFilename}</code> → <strong>Open</strong>{" "}
                (first run may need this for Gatekeeper)
              </li>
              <li>
                If macOS blocks it: Terminal →{" "}
                <code className="text-xs">
                  xattr -d com.apple.quarantine ~/Downloads/{setupFilename}
                </code>
                , then open again
              </li>
              <li>
                Confirm the window shows{" "}
                <strong>Doud v{displayVersion}</strong> - if not, hard-refresh /models/ooo and
                download again
              </li>
              <li>
                Wait until it says <strong>Done</strong>, then restart Rhino 8
              </li>
              <li>
                In Rhino: open a saved <code className="text-xs">.3dm</code> →{" "}
                <code className="text-xs">Connect</code> or type{" "}
                <code className="text-xs">dc</code>
              </li>
            </ol>
          ) : (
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
                <strong>Doud v{displayVersion}</strong> - if not, hard-refresh /models/ooo and
                download again
              </li>
              <li>
                Wait until it says <strong>Success</strong> - Rhino opens, installs Doud, then
                closes
              </li>
              <li>
                In Rhino: open a saved <code className="text-xs">.3dm</code> →{" "}
                <code className="text-xs">Connect</code> or type{" "}
                <code className="text-xs">dc</code>
              </li>
            </ol>
          )}
        </div>
      ) : null}

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <details className="text-xs text-[var(--esi-text-muted)]">
        <summary className="cursor-pointer">Manual install (advanced)</summary>
        {isMac ? (
          <p className="mt-2">
            Open Rhino 8, open Finder to{" "}
            <code className="text-xs">
              ~/Library/Application Support/McNeel/Rhinoceros/8.0/Plug-ins/Dood
              (4e8f1a2b-3c5d-4e6f-9a0b-1c2d3e4f5a6b)
            </code>
            , and drag <code className="text-xs">Ooo.Rhino.rhp</code> into the Rhino window (do
            not double-click the file).
          </p>
        ) : (
          <p className="mt-2">
            Open Rhino, open Explorer to{" "}
            <code className="text-xs">
              %ProgramData%\McNeel\Rhinoceros\8.0\Plug-ins\Dood
              (4e8f1a2b-3c5d-4e6f-9a0b-1c2d3e4f5a6b)
            </code>
            , and drag <code className="text-xs">Ooo.Rhino.rhp</code> into the Rhino window (do
            not double-click the file).
          </p>
        )}
      </details>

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
