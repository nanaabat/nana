"use client";

import { useEffect, useState, type ComponentType } from "react";
import { RhinoConnectWizard } from "@/components/rhino/RhinoConnectWizard";
import { RevitConnectWizard } from "@/components/revit/RevitConnectWizard";
import { IllustratorConnectWizard } from "@/components/illustrator/IllustratorConnectWizard";
import { EchoUnifiedSetupWizard } from "@/components/echo/EchoUnifiedSetupWizard";
import type { OooSessionPayload } from "@/lib/ooo/session";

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
};

export function EchoHostSetupTabs({ session }: Props) {
  const [hosts, setHosts] = useState<HostManifest[]>([]);
  const liveHosts = hosts.filter((h) => h.setup_live && h.status !== "suspend");
  const [active, setActive] = useState<string>("rhino");

  useEffect(() => {
    fetch("/api/echo/hosts", { cache: "no-store" })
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

  return (
    <div className="flex flex-col gap-6">
      <EchoUnifiedSetupWizard session={session} />

      <div className="flex flex-col gap-4">
        <p className="text-sm font-medium text-[var(--esi-text-muted)]">
          Or set up one app
        </p>

        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Echo host setup">
          {liveHosts.map((h) => (
            <button
              key={h.tool}
              type="button"
              role="tab"
              aria-selected={active === h.tool}
              className={`rounded-md px-3 py-1.5 text-sm ${
                active === h.tool
                  ? "bg-[var(--esi-accent)] text-white"
                  : "border border-[var(--esi-border)] bg-[var(--esi-surface)]"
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
          Coming soon:{" "}
          {upcoming.map((h) => h.label).join(", ")} — same Echo cloud on Render (
          <code>OOO-ECHO-r1</code>), separate install per host.
        </p>
      ) : null}
    </div>
  );
}
