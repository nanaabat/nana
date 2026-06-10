"use client";

import type { StudioVaultChronicle } from "@/lib/db/states";
import { VaultTimelineRail } from "@/components/studio/VaultTimelineRail";

type DemoVaultOverviewProps = {
  vaults: StudioVaultChronicle[];
  selectedVaultId: string | null;
  onSelectVault: (id: string) => void;
};

export function DemoVaultOverview({ vaults, selectedVaultId, onSelectVault }: DemoVaultOverviewProps) {
  return (
    <section className="esi-demo-vaults" aria-labelledby="demo-vaults-heading">
      <h3 id="demo-vaults-heading" className="esi-workspace-section__title">
        All 7 vaults on the machine
      </h3>
      <div className="esi-demo-vaults__grid">
        {vaults.map((vault) => (
          <button
            key={vault.project.id}
            type="button"
            className={`esi-demo-vaults__card${selectedVaultId === vault.project.id ? " is-active" : ""}`}
            onClick={() => onSelectVault(vault.project.id)}
          >
            <div className="esi-demo-vaults__card-head">
              <h4>{vault.project.title}</h4>
              <span>{vault.project.state_count} versions</span>
            </div>
            <VaultTimelineRail
              projectId={vault.project.id}
              states={vault.states}
              maxDots={14}
            />
            <p className="esi-demo-vaults__vis">{vault.project.visibility}</p>
          </button>
        ))}
      </div>
    </section>
  );
}
