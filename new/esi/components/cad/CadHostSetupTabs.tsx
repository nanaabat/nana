"use client";

import { useEffect, useState, type ComponentType } from "react";
import { RhinoConnectWizard } from "@/components/rhino/RhinoConnectWizard";
import { RevitConnectWizard } from "@/components/revit/RevitConnectWizard";
import { IllustratorConnectWizard } from "@/components/illustrator/IllustratorConnectWizard";
import { EchoUnifiedSetupWizard } from "@/components/echo/EchoUnifiedSetupWizard";
import { ProductSetupDownloadCard } from "@/components/cad/ProductSetupDownloadCard";
import {
  PRODUCT_CAD_SETUP,
  type CadSetupProduct,
} from "@/lib/ooo/product-cad-setup";
import type { OooSessionPayload } from "@/lib/ooo/session";

export type { CadSetupProduct };

type HostManifest = {
  tool: string;
  label: string;
  status: string;
  setup_live: boolean;
};

const ECHO_HOST_WIZARDS: Record<
  string,
  ComponentType<{ session: OooSessionPayload | null }>
> = {
  rhino: RhinoConnectWizard,
  revit: RevitConnectWizard,
  illustrator: IllustratorConnectWizard,
};

type Props = {
  session: OooSessionPayload | null;
  product: CadSetupProduct;
};

/**
 * Shared CAD shape: Install for all CAD apps + per-CAD tabs (Rhino / Revit / Illustrator).
 * Each page is scoped to its product. Never labels the host install as a "plugin".
 * Non-Echo products never mount Echo setup wizards or Echo download URLs.
 */
export function CadHostSetupTabs({ session, product }: Props) {
  const [hosts, setHosts] = useState<HostManifest[]>([]);
  const liveHosts = hosts.filter((h) => h.setup_live && h.status !== "suspend");
  const [active, setActive] = useState<string>("rhino");
  const route = PRODUCT_CAD_SETUP[product];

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

  const upcoming = hosts.filter((h) => !h.setup_live && h.status !== "suspend");
  const activeHost = liveHosts.find((h) => h.tool === active) ?? liveHosts[0];
  const activeTool = activeHost?.tool ?? active;
  const ActiveEchoWizard =
    product === "echo" ? ECHO_HOST_WIZARDS[activeTool] : undefined;
  const tabLabel = `${route.label} host setup`;

  return (
    <div className="flex flex-col gap-6">
      {product === "echo" ? (
        <EchoUnifiedSetupWizard session={session} />
      ) : (
        <ProductSetupDownloadCard product={product} hosts="all" emphasized />
      )}

      <div className="flex flex-col gap-4">
        <p className="text-sm font-medium text-[var(--esi-text-muted)]">
          Or set up one CAD app
        </p>

        <div className="flex flex-wrap gap-2" role="tablist" aria-label={tabLabel}>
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

        {product === "echo" && ActiveEchoWizard ? (
          <ActiveEchoWizard session={session} />
        ) : activeHost ? (
          <ProductSetupDownloadCard
            product={product}
            hosts={activeHost.tool}
            hostLabel={activeHost.label}
          />
        ) : null}
      </div>

      {upcoming.length > 0 ? (
        <p className="text-xs text-[var(--esi-text-muted)]">
          Coming soon: {upcoming.map((h) => h.label).join(", ")}. Same {route.label}{" "}
          cloud; separate install per CAD app.
        </p>
      ) : null}
    </div>
  );
}
