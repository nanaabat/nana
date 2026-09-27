"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DOOD_NAME, DOUD_PRONUNCIATION_HINT } from "@/lib/ooo/dood";
import { DOUD_WINDOWS_MIC_SETUP_NOTE } from "@/lib/echo/doud-mic-windows-hint";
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
  const doudFilename = `EchoSetup-Illustrator-v${displayVersion}-doud.cmd`;
  const doudOpen = session?.hey_dood?.teacher_enabled === true;

  async function downloadEchoSetup(buddy: "quiet" | "voice" = "quiet") {
    setError(null);
    setLoading(true);
    try {
      const buddyQs = buddy === "voice" ? "&buddy=voice" : "";
      await downloadFrom(
        `/api/illustrator/setup?download=auto${buddyQs}`,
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
        <h2 className="text-lg font-semibold text-[var(--esi-text)]">
          Install {DOOD_NAME} for Illustrator
        </h2>
        <p className="mt-1 text-xs text-[var(--esi-text-muted)]">{DOUD_PRONUNCIATION_HINT}</p>
        <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
          Same {DOOD_NAME} install and the same parking permit as Rhino. The {DOOD_NAME} panel opens
          with Illustrator, matches your UI brightness, and shows Seals and Moments for the open
          file.
        </p>
      </div>

      <p className="rounded-md border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-3 py-2 text-xs text-[var(--esi-text-muted)]">
        Setup version:{" "}
        <code className="text-[var(--esi-text)]">
          DoodSetup Illustrator v{displayVersion}
        </code>
      </p>

      {endpoint ? (
        <p className="rounded-md bg-[var(--esi-surface-elevated)] px-3 py-2 text-xs text-[var(--esi-text-muted)]">
          {DOOD_NAME} cloud: <code className="text-[var(--esi-text)]">{endpoint}</code>
        </p>
      ) : null}

      <ol className="list-decimal space-y-1 pl-5 text-sm text-[var(--esi-text-muted)]">
        <li>Download and run the setup file on this PC (signed in here first).</li>
        <li>Quit Illustrator completely, then reopen it. {DOOD_NAME} opens by itself.</li>
        <li>
          If it does not: <strong>Window - Extensions - {DOOD_NAME}</strong>
        </li>
        <li>
          Open any <code className="text-xs">.ai</code> file. Documents you connected before
          reconnect on their own; new ones show a Connect button.
        </li>
        <li>
          Press <strong>Seal</strong> to name the moment by date and time. Hover a moment to preview,
          click to hold it, Land to make it your Working drawing.
        </li>
      </ol>

      {error ? (
        <p className="rounded-md border border-[var(--esi-border-subtle)] bg-[var(--esi-surface)] px-3 py-2 text-sm text-[var(--esi-text)]">
          {error}
        </p>
      ) : null}

      {done ? (
        <p className="rounded-md border border-[var(--esi-border-subtle)] bg-[var(--esi-surface)] px-3 py-2 text-sm text-[var(--esi-text)]">
          Downloaded <code>{setupFilename}</code>. Run it, restart Illustrator, then open {DOOD_NAME}{" "}
          under Window - Extensions.
        </p>
      ) : (
        <Button onClick={() => downloadEchoSetup("quiet")} disabled={loading}>
          {loading ? "Preparing download..." : `Download ${setupFilename}`}
        </Button>
      )}

      {doudOpen && !done ? (
        <div className="rounded-md border border-[var(--esi-border-subtle)] bg-[var(--esi-surface)] p-3">
          <p className="text-sm text-[var(--esi-text)]">
            <strong>{DOOD_NAME} voice buddy</strong> (test build). Same panel, plus spoken help: press
            Listen or say <em>hey doud</em>, <em>doud</em>, or <em>dude</em>. Doud points at the tool
            you need, presses Connect or Seal when you name them, and swaps turns with{" "}
            <em>dude, my turn</em> / <em>dude, your turn</em>. It never edits your paths.
          </p>
          <Button
            variant="secondary"
            className="mt-2"
            onClick={() => downloadEchoSetup("voice")}
            disabled={loading}
          >
            {loading ? "Preparing download..." : `Download ${doudFilename}`}
          </Button>
          <p className="mt-2 text-xs text-[var(--esi-text-muted)]">{DOUD_WINDOWS_MIC_SETUP_NOTE}</p>
        </div>
      ) : null}
    </Card>
  );
}
