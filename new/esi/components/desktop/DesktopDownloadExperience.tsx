"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ESI_DESK } from "@/lib/copy/brand";

type DesktopInfoResponse = {
  app?: {
    version?: string | null;
  };
  downloadUrl?: string;
  installerFilename?: string | null;
};

const downloadBtnClass =
  "esi-desk-card__download inline-flex w-full items-center justify-center rounded-xl border border-[var(--esi-border)] bg-[var(--esi-accent)] px-7 py-3.5 text-[0.9375rem] font-semibold tracking-[-0.01em] text-[var(--esi-on-accent)] transition hover:bg-[var(--esi-accent-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--esi-border)] focus:ring-offset-2 focus:ring-offset-[var(--esi-bg)] sm:w-auto";

export function DesktopDownloadExperience({
  variant = "compact",
}: {
  variant?: "compact" | "full";
}) {
  const [info, setInfo] = useState<DesktopInfoResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const autoStarted = useRef(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch("/api/desktop/info", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as DesktopInfoResponse;
        if (!cancelled) setInfo(json);
      } catch {
        // keep defaults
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
  const filename = info?.installerFilename ?? "Esi-Setup.exe";
  const version = info?.app?.version ?? null;

  // On the dedicated download page, start the installer while staying on this page.
  useEffect(() => {
    if (variant !== "full" || loading || autoStarted.current) return;
    autoStarted.current = true;
    const frame = window.requestAnimationFrame(() => {
      const a = document.createElement("a");
      a.href = downloadUrl;
      a.setAttribute("download", filename);
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [variant, loading, downloadUrl, filename]);

  return (
    <div className={variant === "full" ? "space-y-6" : "esi-desk-card__actions space-y-4"}>
      {variant === "full" ? (
        <div>
          <h1 className="text-2xl font-semibold text-[var(--esi-text)]">Download {ESI_DESK}</h1>
          {version ? (
            <p className="mt-1 text-sm text-[var(--esi-text-muted)]">Version {version}</p>
          ) : loading ? (
            <p className="mt-1 text-sm text-[var(--esi-text-muted)]">Loading…</p>
          ) : null}
          <p className="mt-3 text-sm text-[var(--esi-text-muted)]">
            Your download should start automatically. If it doesn&apos;t, use the button below.
          </p>
        </div>
      ) : null}

      <a href={downloadUrl} download={filename} rel="noopener noreferrer" className={downloadBtnClass}>
        Download {ESI_DESK}
      </a>

      {variant === "compact" && version ? (
        <p className="esi-desk-card__version font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--esi-text-muted)]">
          v{version}
        </p>
      ) : null}

      {variant === "full" ? (
        <p className="text-xs text-[var(--esi-text-muted)]">
          Desktop + web · By installing you agree to our{" "}
          <Link href="/legal/terms" className="underline-offset-2 hover:underline">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/legal/privacy" className="underline-offset-2 hover:underline">
            Privacy Policy
          </Link>
          .
        </p>
      ) : null}
    </div>
  );
}
