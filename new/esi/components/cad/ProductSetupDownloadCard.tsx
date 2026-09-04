"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  PRODUCT_CAD_SETUP,
  type CadSetupProduct,
} from "@/lib/ooo/product-cad-setup";

type Props = {
  product: CadSetupProduct;
  hosts: "all" | string;
  hostLabel?: string;
  emphasized?: boolean;
};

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

/**
 * Setup download card. Two words max.
 * Download starts in 0s via same-origin navigation (no blob wait).
 */
export function ProductSetupDownloadCard({
  product,
  hosts,
  hostLabel,
  emphasized = false,
}: Props) {
  const route = PRODUCT_CAD_SETUP[product];
  const [done, setDone] = useState(false);
  const [versionPayload, setVersionPayload] = useState<Record<string, unknown> | null>(
    null,
  );

  const downloadUrl = route.downloadUrl(hosts);
  const available = Boolean(downloadUrl);
  const title = hosts === "all" ? route.universalTitle : (hostLabel ?? hosts);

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

  const displayVersion =
    typeof versionPayload?.version === "string" ? versionPayload.version : null;
  const filename = resolveFilename(product, hosts, versionPayload);

  function onDownload() {
    if (!downloadUrl) return;
    const a = document.createElement("a");
    a.href = downloadUrl;
    a.setAttribute("download", filename);
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setDone(true);
  }

  return (
    <Card
      className={`flex max-w-xl flex-col gap-4 p-6 ${
        emphasized ? "border-2 border-[var(--esi-accent)]/30" : ""
      }`}
    >
<<<<<<< HEAD
      <div>
        {hosts === "all" ? (
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--esi-accent)]">
            Install for all CAD apps
          </p>
        ) : (
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--esi-text-muted)]">
            {hostLabel ?? hosts}
          </p>
        )}
        <h2 className="mt-1 text-lg font-semibold text-[var(--esi-text)]">{title}</h2>
        {lede ? (
          <p className="mt-1 text-sm text-[var(--esi-text-muted)]">{lede}</p>
        ) : null}
        {hosts === "all" && products.length > 1 ? (
          <p className="mt-2 text-sm text-[var(--esi-text)]">
            Includes: {products.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(", ")}
          </p>
        ) : null}
      </div>
=======
      <h2 className="text-lg font-semibold text-[var(--esi-text)]">{title}</h2>
>>>>>>> 39bc652f (Start Dood Download in 0s via direct same-origin link.)

      {displayVersion && available ? (
        <p className="font-mono text-xs text-[var(--esi-text-muted)]">v{displayVersion}</p>
      ) : null}

      {!available ? (
        <p
          className="rounded-md border border-[var(--esi-border-subtle)] bg-[var(--esi-surface)] px-3 py-2 text-sm text-[var(--esi-text)]"
          role="status"
        >
          {route.unavailableMessage(hostLabel ?? hosts)}
        </p>
      ) : null}

      {done ? (
        <p className="rounded-md border border-[var(--esi-border-subtle)] bg-[var(--esi-surface)] px-3 py-2 text-sm text-[var(--esi-text)]">
          Run .cmd
        </p>
      ) : null}

      {available ? (
        <Button onClick={onDownload} type="button">
          Download
        </Button>
      ) : null}
    </Card>
  );
}
