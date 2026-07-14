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
  /** `all` = universal all-CAD card; otherwise a CAD host tool id. */
  hosts: "all" | string;
  hostLabel?: string;
  /** Emphasize the universal card. */
  emphasized?: boolean;
};

async function downloadFrom(url: string, filename: string) {
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const msg = data.error ?? data.message;
    throw new Error(typeof msg === "string" ? msg : `Download failed (${res.status})`);
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(objectUrl);
}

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
 * Product-scoped setup download (universal all-CAD or one CAD host).
 * Never falls back to Echo APIs for non-Echo products. No Rhino version pickers.
 */
export function ProductSetupDownloadCard({
  product,
  hosts,
  hostLabel,
  emphasized = false,
}: Props) {
  const route = PRODUCT_CAD_SETUP[product];
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [versionPayload, setVersionPayload] = useState<Record<string, unknown> | null>(
    null,
  );

  const unavailableLabel =
    hosts === "all" ? "all CAD apps" : (hostLabel ?? hosts);
  const downloadUrl = route.downloadUrl(hosts);
  const available = Boolean(downloadUrl);
  const title =
    hosts === "all"
      ? route.universalTitle
      : `${route.label} Setup for ${hostLabel ?? hosts}`;
  const lede =
    hosts === "all"
      ? route.universalLede
      : available
        ? `Install ${route.label} for ${hostLabel ?? hosts} only. CAD auth and Esi for this app; other CAD apps stay unchanged.`
        : null;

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

  const products =
    Array.isArray(versionPayload?.enable_products)
      ? (versionPayload.enable_products as string[])
      : [];
  const displayVersion =
    typeof versionPayload?.version === "string" ? versionPayload.version : null;
  const filename = resolveFilename(product, hosts, versionPayload);

  async function onDownload() {
    if (!downloadUrl) return;
    setError(null);
    setLoading(true);
    try {
      await downloadFrom(downloadUrl, filename);
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Download failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card
      className={`flex max-w-xl flex-col gap-4 p-6 ${
        emphasized ? "border-2 border-[var(--esi-accent)]/30" : ""
      }`}
    >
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
        {hosts === "all" && products.length > 0 ? (
          <p className="mt-2 text-sm text-[var(--esi-text)]">
            Will enable: {products.join(", ")}
          </p>
        ) : null}
        {hosts === "all" && product === "ooo" && products.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--esi-text-muted)]">
            Sign in to see which models this install enables.
          </p>
        ) : null}
      </div>

      {displayVersion && available ? (
        <p className="rounded-md border border-[var(--esi-border-subtle)] bg-[var(--esi-surface)] px-3 py-2 text-xs text-[var(--esi-text-muted)]">
          Setup version:{" "}
          <code className="text-[var(--esi-text)]">
            {route.label}Setup v{displayVersion}
          </code>
        </p>
      ) : null}

      {!available ? (
        <p
          className="rounded-md border border-[var(--esi-border-subtle)] bg-[var(--esi-surface)] px-3 py-2 text-sm text-[var(--esi-text)]"
          role="status"
        >
          {route.unavailableMessage(unavailableLabel)}
        </p>
      ) : null}

      {error ? (
        <p
          className="rounded-md border border-[var(--esi-border-subtle)] bg-[var(--esi-surface)] px-3 py-2 text-sm text-[var(--esi-text)]"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      {done ? (
        <p className="rounded-md border border-[var(--esi-border-subtle)] bg-[var(--esi-surface)] px-3 py-2 text-sm text-[var(--esi-text)]">
          Download started. Run the installer, then open your CAD app and connect.
        </p>
      ) : null}

      {available ? (
        <>
          <Button onClick={onDownload} disabled={loading}>
            {loading
              ? "Preparing…"
              : `Download ${route.label} Setup${displayVersion ? ` v${displayVersion}` : ""}`}
          </Button>
          <p className="text-xs text-[var(--esi-text-muted)]">
            Saves as <code className="text-[var(--esi-text)]">{filename}</code>
          </p>
        </>
      ) : null}
    </Card>
  );
}
