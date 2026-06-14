"use client";

import { useState } from "react";
import { DemoBanner } from "@/components/demo/DemoBanner";
import { DemoVaultOverview } from "@/components/demo/DemoVaultOverview";
import { OooSessionProvider } from "@/components/ooo/OooSessionProvider";
import { TimeMachineCockpit } from "@/components/studio/TimeMachineCockpit";
import { DEMO_PROJECTS, DEMO_STUDIO_VAULTS } from "@/lib/demo/showcase-data";

export default function DemoStudioPage() {
  const [selectedVaultId, setSelectedVaultId] = useState(DEMO_STUDIO_VAULTS[0]?.project.id ?? null);

  return (
    <OooSessionProvider>
      <DemoBanner active="studio" />
      <div className="esi-demo-page">
        <TimeMachineCockpit
          projects={DEMO_PROJECTS}
          demoVaults={DEMO_STUDIO_VAULTS}
          demoProjectLinks
          selectedVaultId={selectedVaultId}
          onSelectVault={setSelectedVaultId}
        />
        <DemoVaultOverview
          vaults={DEMO_STUDIO_VAULTS}
          selectedVaultId={selectedVaultId}
          onSelectVault={setSelectedVaultId}
        />
      </div>
    </OooSessionProvider>
  );
}
