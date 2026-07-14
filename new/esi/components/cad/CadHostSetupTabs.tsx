"use client";

import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { RhinoConnectWizard } from "@/components/rhino/RhinoConnectWizard";
import { RevitConnectWizard } from "@/components/revit/RevitConnectWizard";
import { IllustratorConnectWizard } from "@/components/illustrator/IllustratorConnectWizard";
import { EchoUnifiedSetupWizard } from "@/components/echo/EchoUnifiedSetupWizard";
import type { OooSessionPayload } from "@/lib/ooo/session";

export type CadSetupProduct = "ooo" | "echo" | "mist" | "orwd" | "inum";

type HostManifest = {
  tool: string;
  label: string;
  status: string;
  setup_live: boolean;
};

const WIZARDS: Record<string, ComponentType<{ session: OooSessionPayload | null }>> = {
  rhino: RhinoConnectWizard,
  revit: RevitConnectWizard,
  illustrator: IllustratorConnectWizard,
};

type Props = {
  session: OooSessionPayload | null;
  product: CadSetupProduct;
  /** Primary universal download slot (OOO Setup, Mist all-CAD, etc.). */
  universalSlot?: ReactNode;
  /** When true, show Echo unified multi-host wizard as the universal block. */
  useEchoUnified?: boolean;
};

/**
 * Shared CAD shape: Install for all CAD apps + per-CAD tabs (Rhino / Revit / Illustrator).
 * Never labels the host install as a "plugin".
 */
export function CadHostSetupTabs({
  session,
  product,
  universalSlot,
  useEchoUnified = false,
}: Props) {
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

  const upcoming = hosts.filter((h) => !h.setup_live && h.status !== "suspend");
  const ActiveWizard = WIZARDS[active];
  const tabLabel =
    product === "ooo"
      ? "OOO host setup"
      : product === "echo"
        ? "Echo host setup"
        : `${product} host setup`;

  return (
    <div className="flex flex-col gap-6">
      {universalSlot ? (
        universalSlot
      ) : useEchoUnified ? (
        <EchoUnifiedSetupWizard session={session} />
      ) : null}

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

        {ActiveWizard ? <ActiveWizard session={session} /> : null}
      </div>

      {upcoming.length > 0 ? (
        <p className="text-xs text-[var(--esi-text-muted)]">
          Coming soon: {upcoming.map((h) => h.label).join(", ")}. Same OOO cloud; separate
          install per CAD app.
        </p>
      ) : null}
    </div>
  );
}
