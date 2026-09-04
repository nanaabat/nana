"use client";

import { useEffect, useState } from "react";
import { ProductSetupDownloadCard } from "@/components/cad/ProductSetupDownloadCard";
import type { CadSetupProduct } from "@/lib/ooo/product-cad-setup";
import type { OooSessionPayload } from "@/lib/ooo/session";

export type { CadSetupProduct };

type HostManifest = {
  tool: string;
  label: string;
  status: string;
  setup_live: boolean;
};

type Props = {
  session: OooSessionPayload | null;
  product: CadSetupProduct;
};

/** All-apps download + per-CAD tabs. Two words max. */
export function CadHostSetupTabs({ session: _session, product }: Props) {
  const [hosts, setHosts] = useState<HostManifest[]>([]);
  const liveHosts = hosts.filter((h) => h.setup_live && h.status !== "suspend");
  const [active, setActive] = useState<string>("rhino");

  useEffect(() => {
    fetch("/api/ooo/hosts", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.hosts) {
          const list = data.hosts as HostManifest[];
          setHosts(list);
          const firstLive = list.find((h) => h.setup_live && h.status !== "suspend");
          if (firstLive) setActive(firstLive.tool);
        }
      })
      .catch(() => {});
  }, []);

  const activeHost = liveHosts.find((h) => h.tool === active) ?? liveHosts[0];

  return (
    <div className="flex flex-col gap-6">
      <ProductSetupDownloadCard product={product} hosts="all" emphasized />

      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Hosts">
          {liveHosts.map((h) => (
            <button
              key={h.tool}
              type="button"
              role="tab"
              aria-selected={active === h.tool}
              className={`rounded-md px-3 py-1.5 text-sm ${
                active === h.tool
                  ? "bg-[var(--esi-accent)] text-[var(--esi-on-accent)]"
                  : "border border-[var(--esi-border-subtle)] bg-[var(--esi-surface)] text-[var(--esi-text)]"
              }`}
              onClick={() => setActive(h.tool)}
            >
              {h.label}
            </button>
          ))}
        </div>

        {activeHost ? (
          <ProductSetupDownloadCard
            product={product}
            hosts={activeHost.tool}
            hostLabel={activeHost.label}
          />
        ) : null}
      </div>
    </div>
  );
}
