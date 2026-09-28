"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import {
  PRODUCT_CAD_SETUP,
  type CadSetupProduct,
} from "@/lib/ooo/product-cad-setup";
import { DOUD_WINDOWS_MIC_SETUP_NOTE } from "@/lib/echo/doud-mic-windows-hint";
import { doodFallbackFilename } from "@/lib/ooo/dood";
import { ECHO_SETUP_VERSION } from "@/lib/rhino/echo-setup-version";
import type { OooSessionPayload } from "@/lib/ooo/session";

type Props = {
  product: CadSetupProduct;
  hosts?: "all" | string;
  session?: OooSessionPayload | null;
  /** Paid Campus. One quiet Download Doud, labeled with that version. */
  quietOnly?: boolean;
};

type DownloadBuddy = "quiet" | "voice";

function filenameFromDisposition(header: string | null): string | null {
  if (!header) return null;
  const match = /filename="([^"]+)"/i.exec(header);
  return match?.[1]?.trim() || null;
}

function resolveFilenameFallback(
  product: CadSetupProduct,
  hosts: "all" | string,
  versionPayload: Record<string, unknown> | null,
  buddy: "quiet" | "voice",
): string {
  if (buddy === "voice") {
    const version =
      typeof versionPayload?.version === "string" && versionPayload.version.trim()
        ? versionPayload.version.trim()
        : null;
    return version
      ? `DoudSetup-v${version}-${hosts === "all" ? "all" : hosts}-doud.cmd`
      : doodFallbackFilename(hosts, "voice");
  }
  const route = PRODUCT_CAD_SETUP[product];
  const filenames = versionPayload?.filenames as Record<string, string> | undefined;
  if (filenames) {
    if (hosts === "all" && filenames.all) return filenames.all;
    if (hosts !== "all" && filenames[hosts]) return filenames[hosts];
  }
  return route.fallbackFilename(hosts);
}

/** Quiet Download, plus a voice Download when this account may use Doud voice. */
export function ProductSetupDownloadCard({
  product,
  hosts = "all",
  session = null,
  quietOnly = false,
}: Props) {
  const route = PRODUCT_CAD_SETUP[product];
  const [active, setActive] = useState<DownloadBuddy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [versionPayload, setVersionPayload] = useState<Record<string, unknown> | null>(
    null,
  );

  const downloadUrl = route.downloadUrl(hosts);
  const available = Boolean(downloadUrl);

  useEffect(() => {
    if (!route.versionUrl || !available) return;
    fetch(route.versionUrl, { cache: "no-store", credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data === "object") {
          setVersionPayload(data as Record<string, unknown>);
        }
      })
      .catch(() => {});
  }, [route.versionUrl, available]);

  const version =
    typeof versionPayload?.version === "string" && versionPayload.version.trim()
      ? versionPayload.version.trim()
      : null;
  const voiceVersion =
    typeof versionPayload?.voice_version === "string" && versionPayload.voice_version.trim()
      ? versionPayload.voice_version.trim()
      : version;

  const staffVoice =
    !quietOnly &&
    (session?.hey_dood?.teacher_enabled === true || versionPayload?.doud_voice === true);
  const showWindowsMicNote =
    staffVoice &&
    typeof navigator !== "undefined" &&
    /Windows/i.test(navigator.userAgent);

  async function onDownload(buddy: DownloadBuddy) {
    if (!downloadUrl || active) return;
    setError(null);
    setActive(buddy);
    const url =
      buddy === "voice"
        ? `${downloadUrl}${downloadUrl.includes("?") ? "&" : "?"}buddy=voice`
        : downloadUrl;
    try {
      const res = await fetch(url, { credentials: "include", cache: "no-store" });
      if (!res.ok) {
        let message = "Doud could not be downloaded. Refresh and try again.";
        try {
          const body = (await res.json()) as { error?: string };
          if (body.error?.trim()) message = body.error.trim();
        } catch {
          /* keep fallback */
        }
        setError(message);
        setActive(null);
        return;
      }
      const buddyHeader = res.headers.get("X-Dood-Buddy");
      const stamped: "quiet" | "voice" = buddyHeader === "voice" ? "voice" : "quiet";
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.setAttribute(
        "download",
        filenameFromDisposition(res.headers.get("Content-Disposition")) ??
          resolveFilenameFallback(product, hosts, versionPayload, stamped),
      );
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);
      setActive(null);
    } catch {
      setError("Doud could not be downloaded. Refresh and try again.");
      setActive(null);
    }
  }

  if (!available) return null;

  const quietVersion = version || ECHO_SETUP_VERSION;
  const quietLabel =
    active === "quiet"
      ? "Preparing..."
      : quietOnly
        ? `Download Doud v${quietVersion}`
        : version
          ? `Download v${version}`
          : "Download";
  const voiceLabel =
    active === "voice"
      ? "Preparing..."
      : version
        ? `Download v${voiceVersion} (Doud voice)`
        : "Download (Doud voice)";

  return (
    <div className="flex flex-col gap-2 items-start">
      <Button onClick={() => void onDownload("quiet")} type="button" disabled={active !== null}>
        {quietLabel}
      </Button>
      {staffVoice ? (
        <>
          <Button
            onClick={() => void onDownload("voice")}
            type="button"
            disabled={active !== null}
            variant="secondary"
          >
            {voiceLabel}
          </Button>
          {showWindowsMicNote ? (
            <p className="m-0 max-w-md text-xs text-[var(--esi-text-muted)]">
              {DOUD_WINDOWS_MIC_SETUP_NOTE}
            </p>
          ) : null}
        </>
      ) : null}
      {error ? (
        <p className="m-0 text-sm text-[var(--esi-text)]" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
