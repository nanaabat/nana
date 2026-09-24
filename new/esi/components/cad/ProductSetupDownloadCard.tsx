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
  const [error, setError] = useState<string | null>(null);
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

  async function onDownload() {
    if (!downloadUrl || phase === "preparing") return;
    setError(null);
    setPhase("preparing");
    try {
      const res = await fetch(downloadUrl, { credentials: "include", cache: "no-store" });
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
      a.setAttribute("download", filename);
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

  return (
    <div className="flex flex-col gap-2 items-start">
      <Button onClick={() => void onDownload()} type="button" disabled={phase === "preparing"}>
        {label}
      </Button>
      {error ? (
        <p className="m-0 text-sm text-[var(--esi-text)]" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
