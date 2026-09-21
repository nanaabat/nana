"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import {
  PRODUCT_CAD_SETUP,
  type CadSetupProduct,
} from "@/lib/ooo/product-cad-setup";

type Props = {
  product: CadSetupProduct;
  hosts?: "all" | string;
};

type DownloadPhase = "idle" | "preparing" | "ready";

function resolveFilename(
  product: CadSetupProduct,
  hosts: "all" | string,
  versionPayload: Record<string, unknown> | null,
): string {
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

/** One Download control. Shows setup version on the button. */
export function ProductSetupDownloadCard({
  product,
  hosts = "all",
}: Props) {
  const route = PRODUCT_CAD_SETUP[product];
  const [phase, setPhase] = useState<DownloadPhase>("idle");
  const [versionPayload, setVersionPayload] = useState<Record<string, unknown> | null>(
    null,
  );

  const downloadUrl = route.downloadUrl(hosts);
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

  const filename = resolveFilename(product, hosts, versionPayload);
  const version =
    typeof versionPayload?.version === "string" && versionPayload.version.trim()
      ? versionPayload.version.trim()
      : null;

  function onDownload() {
    if (!downloadUrl || phase === "preparing") return;
    setPhase("preparing");
    const a = document.createElement("a");
    a.href = downloadUrl;
    a.setAttribute("download", filename);
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  if (!available) return null;

  const label =
    phase === "preparing"
      ? "Preparing..."
      : version
        ? `Download v${version}`
        : "Download";

  return (
    <div className="flex flex-col gap-2 items-start">
      <Button onClick={onDownload} type="button" disabled={phase === "preparing"}>
        {label}
      </Button>
      {version ? (
        <>
          <p className="text-sm text-[var(--esi-text-muted)] m-0">DoodSetup {version}</p>
          <p className="text-xs text-[var(--esi-text-muted)] m-0">powered by ooo</p>
        </>
      ) : null}
    </div>
  );
}
