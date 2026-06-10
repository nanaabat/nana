"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { DesktopDownloadTestSiteBanner } from "@/components/desktop/DesktopDownloadTestSiteBanner";
import { ESI_DESK } from "@/lib/copy/brand";
import { Card } from "@/components/ui/Card";

type DesktopInfoResponse = {
  app?: {
    platform?: string;
    version?: string | null;
    releaseDate?: string | null;
  };
  updateFeedUrl?: string;
  updateFeedUrls?: {
    x64: string;
    ia32: string;
    arm64: string;
  };
  updateFeedUrlLegacy?: string;
  downloadUrl?: string;
  installerFilename?: string | null;
  installerArch?: "x64" | "ia32" | "arm64" | null;
  installerArchLabel?: string | null;
  installerArchHint?: string | null;
  alternateWindowsInstaller?: {
    arch: "ia32";
    label: string;
    downloadUrl: string;
  } | null;
  sha512?: string | null;
  trustHint?: string | null;
  error?: string;
};

const primaryLinkClass =
  "inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--esi-border)] bg-[var(--esi-accent)] px-4 py-3 text-sm font-semibold text-[var(--esi-text)] transition hover:bg-[var(--esi-surface-elevated)] focus:outline-none focus:ring-2 focus:ring-[var(--esi-border)] focus:ring-offset-2 focus:ring-offset-[var(--esi-bg)] sm:w-auto sm:min-w-[220px]";

const secondaryLinkClass =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface)] px-4 py-2 text-sm font-medium text-[var(--esi-text)] transition hover:bg-[var(--esi-surface-elevated)]";

function shortenHash(hash: string, head = 14, tail = 10): string {
  if (hash.length <= head + tail + 3) return hash;
  return `${hash.slice(0, head)}…${hash.slice(-tail)}`;
}

export function DesktopDownloadExperience({
  variant = "compact",
}: {
  variant?: "compact" | "full";
}) {
  const [info, setInfo] = useState<DesktopInfoResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [clientArchHint, setClientArchHint] = useState<string | null>(null);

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

  useEffect(() => {
    const ua = (
      navigator as Navigator & {
        userAgentData?: {
          getHighEntropyValues?: (keys: string[]) => Promise<{ bitness?: string; architecture?: string }>;
        };
      }
    ).userAgentData;
    if (!ua?.getHighEntropyValues) return;
    ua
      .getHighEntropyValues(["architecture", "bitness"])
      .then((hints) => {
        const bits = hints.bitness;
        if (bits === "64") {
          setClientArchHint(
            "This browser reports a 64-bit platform — the x64 installer below is almost always correct."
          );
        } else if (bits === "32") {
          setClientArchHint(
            "This browser reports a 32-bit platform. Use the ia32 installer only if Windows Settings → System → About shows a 32-bit operating system."
          );
        }
      })
      .catch(() => {});
  }, []);

  const downloadUrl = info?.downloadUrl ?? "/api/desktop/download/windows";
  const filename = info?.installerFilename ?? "Esi-Setup.exe";
  const version = info?.app?.version ?? null;
  const releaseDate = info?.app?.releaseDate ?? null;
  const sha512 = info?.sha512 ?? null;
  const installerArch = info?.installerArch ?? null;
  const installerArchLabel = info?.installerArchLabel ?? null;
  const installerArchHint = info?.installerArchHint ?? null;
  const alternateIa32 = info?.alternateWindowsInstaller;
  const trustHint =
    info?.trustHint ??
    "Browsers may warn on unsigned or newly published installers. Authenticode signing improves trust over time.";

  const checksumLine = useMemo(() => {
    if (!sha512) return null;
    return shortenHash(sha512);
  }, [sha512]);

  async function copySha512() {
    if (!sha512) return;
    try {
      await navigator.clipboard.writeText(sha512);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  }

  const headingClass =
    variant === "full"
      ? "text-2xl font-semibold text-[var(--esi-text)]"
      : "text-base font-semibold text-[var(--esi-text)]";
  const subClass =
    variant === "full"
      ? "mt-2 text-base text-[var(--esi-text-muted)]"
      : "mt-1 text-sm text-[var(--esi-text-muted)]";

  return (
    <div className={variant === "full" ? "space-y-8" : "space-y-4"}>
      <div className={variant === "full" ? "max-w-2xl space-y-2" : ""}>
        {variant === "full" ? (
          <>
            <p className="text-sm font-medium uppercase tracking-wide text-[var(--esi-text-muted)]">
              Desktop app
            </p>
            <h1 className={headingClass}>Download {ESI_DESK} (Windows)</h1>
          </>
        ) : (
          <h3 className={headingClass}>{ESI_DESK} (Windows)</h3>
        )}
        <p className={subClass}>
          {loading
            ? "Checking latest release…"
            : version
              ? `Latest build: ${version}${releaseDate ? ` · ${releaseDate}` : ""}`
              : "Desktop releases not published yet — check back soon."}
        </p>
      </div>

      <DesktopDownloadTestSiteBanner />

      <p className="max-w-2xl text-xs leading-relaxed text-[var(--esi-text-muted)]">
        By installing {ESI_DESK} you agree to the{" "}
        <Link href="/legal/installer-agreement" className="font-medium text-[var(--esi-text)] underline-offset-2 hover:underline">
          License Agreement
        </Link>{" "}
        (same as Setup) and our{" "}
        <Link href="/legal/terms" className="font-medium text-[var(--esi-text)] underline-offset-2 hover:underline">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/legal/privacy" className="font-medium text-[var(--esi-text)] underline-offset-2 hover:underline">
          Privacy Policy
        </Link>
        .
      </p>

      <Card className={variant === "full" ? "space-y-6 p-6 sm:p-8" : "space-y-4"}>
        <div className="space-y-3">
          <p className="text-sm font-medium text-[var(--esi-text)]">
            {variant === "full" ? "1. Start the download" : "Download"}
          </p>
          {installerArchLabel ? (
            <div className="rounded-lg border border-[var(--esi-border)] bg-[var(--esi-bg)] px-3 py-2 text-sm">
              <p className="font-medium text-[var(--esi-text)]">
                This download: <span className="text-[var(--esi-accent)]">{installerArchLabel}</span>
              </p>
              {installerArchHint ? (
                <p className="mt-1 text-xs text-[var(--esi-text-muted)]">{installerArchHint}</p>
              ) : null}
            </div>
          ) : null}
          {clientArchHint ? (
            <p className="rounded-lg border border-dashed border-[var(--esi-border)] bg-[var(--esi-surface-elevated)]/30 px-3 py-2 text-xs text-[var(--esi-text-muted)]">
              {clientArchHint}
            </p>
          ) : null}
          <div className="space-y-2 rounded-lg border border-[var(--esi-border)] p-3 text-sm text-[var(--esi-text-muted)]">
            <p className="font-medium text-[var(--esi-text)]">Which file do I need?</p>
            <ul className="list-disc space-y-1 pl-5 text-xs sm:text-sm">
              <li>
                <strong className="text-[var(--esi-text)]">x64 (64-bit)</strong> — matches almost all Windows 10/11
                PCs. Filename contains <code className="rounded bg-[var(--esi-bg)] px-1">Windows-x64</code>.
              </li>
              <li>
                <strong className="text-[var(--esi-text)]">ia32 (32-bit x86)</strong> — only if Settings → System →
                About says <strong>32-bit operating system</strong>. Filename contains{" "}
                <code className="rounded bg-[var(--esi-bg)] px-1">Windows-ia32</code>.
              </li>
            </ul>
            <p className="text-xs">
              Wrong architecture usually fails to run or install cleanly — when in doubt, check{" "}
              <strong>System type</strong> before deleting anything.
            </p>
          </div>
          <p className="text-sm text-[var(--esi-text-muted)]">
            Use the button below — the file stays on this site. Your browser may still show its own
            security banner; that is normal for new or unsigned Windows installers.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <a
              href={downloadUrl}
              download={filename}
              rel="noopener noreferrer"
              className={primaryLinkClass}
            >
              {installerArch === "ia32"
                ? "Download ia32 installer"
                : installerArch === "arm64"
                  ? "Download ARM64 installer"
                  : installerArch === "x64"
                    ? "Download x64 installer"
                    : "Download installer"}
            </a>
            {alternateIa32?.downloadUrl ? (
              <a href={alternateIa32.downloadUrl} className={secondaryLinkClass} rel="noopener noreferrer">
                {alternateIa32.label}
              </a>
            ) : null}
            {variant === "compact" ? (
              <Link href="/download/desktop" className={secondaryLinkClass}>
                Open full download guide
              </Link>
            ) : null}
          </div>
          <p className="text-xs text-[var(--esi-text-muted)]">
            Suggested filename: <code className="rounded bg-[var(--esi-surface-elevated)] px-1.5 py-0.5">{filename}</code>
          </p>
        </div>

        {variant === "full" ? (
          <ol className="list-decimal space-y-4 pl-5 text-sm text-[var(--esi-text-muted)]">
            <li>
              <span className="font-medium text-[var(--esi-text)]">Keep the file</span> if Chrome asks
              whether to keep a “dangerous” download — choose <strong>Keep</strong> or{" "}
              <strong>Show more</strong> → Keep.
            </li>
            <li>
              <span className="font-medium text-[var(--esi-text)]">Run the installer</span> from your
              Downloads folder. Windows SmartScreen may show a blue prompt; click{" "}
              <strong>More info</strong> → <strong>Run anyway</strong> if you trust this release.
            </li>
            <li>
              <span className="font-medium text-[var(--esi-text)]">Stay updated</span> — the app checks
              for updates using the feed below when signed in.
            </li>
          </ol>
        ) : null}

        {checksumLine ? (
          <div className="rounded-lg border border-[var(--esi-border)] bg-[var(--esi-bg)] p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-[var(--esi-text)]">SHA-512 (from release metadata)</span>
              <button
                type="button"
                onClick={copySha512}
                className="text-xs font-medium text-[var(--esi-accent)] underline-offset-2 hover:underline"
              >
                {copied ? "Copied" : "Copy full hash"}
              </button>
            </div>
            <code className="mt-2 block break-all text-xs text-[var(--esi-text-muted)]">{checksumLine}</code>
            <p className="mt-2 text-xs text-[var(--esi-text-muted)]">
              Verify with{" "}
              <code className="rounded bg-[var(--esi-surface-elevated)] px-1">certutil -hashfile &lt;file&gt; SHA512</code>{" "}
              (Windows) or your preferred tool — compare to the full copied value.
            </p>
          </div>
        ) : (
          <p className="text-xs text-[var(--esi-text-muted)]">
            A published <code className="rounded bg-[var(--esi-surface-elevated)] px-1">latest.yml</code> with{" "}
            <code className="rounded bg-[var(--esi-surface-elevated)] px-1">sha512</code> enables checksum display here.
          </p>
        )}

        <div>
          <button
            type="button"
            onClick={() => setDetailsOpen((o) => !o)}
            className="text-left text-sm font-medium text-[var(--esi-text)] underline-offset-2 hover:underline"
          >
            {detailsOpen ? "Hide" : "Why does my browser warn me?"}
          </button>
          {detailsOpen ? (
            <div className="mt-3 space-y-2 rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)]/40 p-3 text-sm text-[var(--esi-text-muted)]">
              <p>{trustHint}</p>
              <p>
                We serve the installer over HTTPS with standard download headers. Chrome’s “Improve
                download protection” message is controlled by Google Safe Browsing and your organization’s
                policies — it cannot be disabled from this app alone.
              </p>
              <p className="text-xs">
                For teams: sign Windows builds with an Authenticode certificate (EV/OV), publish from a
                stable domain, and expect reputation to improve over time. See{" "}
                <code className="rounded bg-[var(--esi-bg)] px-1">docs/esi-desktop-download-security.md</code> in the repo.
              </p>
            </div>
          ) : null}
        </div>

        {info?.updateFeedUrls ? (
          <div className="space-y-2 text-xs text-[var(--esi-text-muted)]">
            <p className="font-medium text-[var(--esi-text)]">Auto-update feeds (one per Windows CPU)</p>
            <ul className="list-disc space-y-1 pl-4">
              <li>
                <span className="text-[var(--esi-text)]">x64</span> —{" "}
                <code className="break-all rounded bg-[var(--esi-surface-elevated)] px-1.5 py-0.5 text-[0.65rem]">
                  {info.updateFeedUrls.x64}
                </code>
              </li>
              <li>
                <span className="text-[var(--esi-text)]">ia32</span> —{" "}
                <code className="break-all rounded bg-[var(--esi-surface-elevated)] px-1.5 py-0.5 text-[0.65rem]">
                  {info.updateFeedUrls.ia32}
                </code>
              </li>
              <li>
                <span className="text-[var(--esi-text)]">arm64</span> —{" "}
                <code className="break-all rounded bg-[var(--esi-surface-elevated)] px-1.5 py-0.5 text-[0.65rem]">
                  {info.updateFeedUrls.arm64}
                </code>
              </li>
            </ul>
            {info.updateFeedUrlLegacy ? (
              <p className="text-[0.7rem]">
                Legacy single feed (older app builds):{" "}
                <code className="break-all rounded bg-[var(--esi-surface-elevated)] px-1.5 py-0.5">
                  {info.updateFeedUrlLegacy}
                </code>
              </p>
            ) : null}
          </div>
        ) : info?.updateFeedUrl ? (
          <p className="text-xs text-[var(--esi-text-muted)]">
            Update feed:{" "}
            <code className="break-all rounded bg-[var(--esi-surface-elevated)] px-2 py-1 text-[0.7rem]">
              {info.updateFeedUrl}
            </code>
          </p>
        ) : null}
      </Card>
    </div>
  );
}
