"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

type DesktopInfoResponse = {
  app?: {
    platform?: string;
    version?: string | null;
    releaseDate?: string | null;
  };
  updateFeedUrl?: string;
  downloadUrl?: string;
  error?: string;
};

export function DesktopDownloadCard() {
  const [info, setInfo] = useState<DesktopInfoResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch("/api/desktop/info", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as DesktopInfoResponse;
        if (cancelled) return;
        setInfo(json);
      } catch {
        // Keep info null; the download button still exists.
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const downloadUrl = info?.downloadUrl ?? "/api/desktop/download/windows";
  const version = info?.app?.version ?? null;
  const releaseDate = info?.app?.releaseDate ?? null;

  return (
    <Card className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-[var(--esi-text)]">
            Esi Desktop (Windows)
          </h3>
          <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
            {loading
              ? "Checking latest release…"
              : version
                ? `Latest: ${version}${releaseDate ? ` · ${releaseDate}` : ""}`
                : "Desktop releases not published yet"}
          </p>
        </div>

        <Button
          type="button"
          variant="secondary"
          className="shrink-0"
          onClick={() => {
            window.open(downloadUrl, "_blank", "noopener,noreferrer");
          }}
        >
          Download
        </Button>
      </div>

      {info?.updateFeedUrl ? (
        <p className="text-xs text-[var(--esi-text-muted)]">
          Auto-updates are backed by:{" "}
          <code className="rounded bg-[var(--esi-surface-elevated)] px-2 py-1 text-[0.7rem]">
            {info.updateFeedUrl}
          </code>
        </p>
      ) : null}
    </Card>
  );
}

