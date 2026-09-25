"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import {
  PRODUCT_CAD_SETUP,
  type CadSetupProduct,
} from "@/lib/ooo/product-cad-setup";
import { doodDownloadUrl, doodFallbackFilename } from "@/lib/ooo/dood";
import type { OooSessionPayload } from "@/lib/ooo/session";

type Props = {
  product: CadSetupProduct;
  hosts?: "all" | string;
  session?: OooSessionPayload | null;
};

type DownloadPhase = "idle" | "preparing" | "ready";

function resolveFilename(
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
    if (hosts === "rhino" || hosts === "all") {
      if (filenames.rhino) return filenames.rhino;
      if (filenames.rhino8) return filenames.rhino8;
    }
  }
  if (typeof versionPayload?.filename === "string") {
    return versionPayload.filename;
  }
  return route.fallbackFilename(hosts);
}

/** One Download control. Staff also get Doud voice under it. */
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
  const doudOpen = session?.hey_dood?.teacher_enabled === true;
  const doudUrl = doudOpen ? doodDownloadUrl(hosts, "voice") : null;
  const available = Boolean(downloadUrl);

  useEffect(() => {
    if (!route.versionUrl || !available) return;
    fetch(route.versionUrl, { cache: "no-store" })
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

  async function onDownload(buddy: "quiet" | "voice" = "quiet") {
    const url = buddy === "voice" ? doudUrl : downloadUrl;
    if (!url || phase === "preparing") return;
    setError(null);
    setPhase("preparing");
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
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.setAttribute("download", resolveFilename(product, hosts, versionPayload, buddy));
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

  const label =
    phase === "preparing"
      ? "Preparing..."
      : version
        ? `Download v${version}`
        : "Download";
  const doudLabel =
    phase === "preparing"
      ? "Preparing..."
      : version
        ? `Download Doud v${version}`
        : "Download Doud";

  return (
    <div className="flex flex-col gap-2 items-start">
      <Button onClick={() => void onDownload("quiet")} type="button" disabled={phase === "preparing"}>
        {label}
      </Button>
      {doudUrl ? (
        <Button
          variant="secondary"
          onClick={() => void onDownload("voice")}
          type="button"
          disabled={phase === "preparing"}
        >
          {doudLabel}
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
