"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import {
  PRODUCT_CAD_SETUP,
  type CadSetupProduct,
} from "@/lib/ooo/product-cad-setup";
import { doodFallbackFilename } from "@/lib/ooo/dood";
import type { OooSessionPayload } from "@/lib/ooo/session";

type Props = {
  product: CadSetupProduct;
  hosts?: "all" | string;
  session?: OooSessionPayload | null;
};

type DownloadPhase = "idle" | "preparing" | "ready";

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
}: Props) {
  const route = PRODUCT_CAD_SETUP[product];
  const [phase, setPhase] = useState<DownloadPhase>("idle");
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

  useEffect(() => {
    if (phase !== "preparing") return;
    const t = window.setTimeout(() => setPhase("ready"), 2500);
    return () => window.clearTimeout(t);
  }, [phase]);

  const version =
    typeof versionPayload?.version === "string" && versionPayload.version.trim()
      ? versionPayload.version.trim()
      : null;

  const staffVoice =
    session?.hey_dood?.teacher_enabled === true || versionPayload?.doud_voice === true;

  async function onDownload(buddy: "quiet" | "voice") {
    if (!downloadUrl || phase === "preparing") return;
    setError(null);
    setPhase("preparing");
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
        setPhase("idle");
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
    } catch {
      setError("Doud could not be downloaded. Refresh and try again.");
      setPhase("idle");
    }
  }

  if (!available) return null;

  const quietLabel =
    phase === "preparing"
      ? "Preparing..."
      : version
        ? `Download v${version}`
        : "Download";
  const voiceLabel =
    phase === "preparing"
      ? "Preparing..."
      : version
        ? `Download v${version} (Doud voice)`
        : "Download (Doud voice)";

  return (
    <div className="flex flex-col gap-2 items-start">
      <Button onClick={() => void onDownload("quiet")} type="button" disabled={phase === "preparing"}>
        {quietLabel}
      </Button>
      {staffVoice ? (
        <Button
          onClick={() => void onDownload("voice")}
          type="button"
          disabled={phase === "preparing"}
          variant="secondary"
        >
          {voiceLabel}
        </Button>
      ) : null}
      {error ? (
        <p className="m-0 text-sm text-[var(--esi-text)]" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
