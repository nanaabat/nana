"use client";

import { TimeMachineCockpit } from "@/components/studio/TimeMachineCockpit";
import type { StudioVaultChronicle } from "@/lib/db/states";
import type { ProjectWithMeta } from "@/types/project";

type StudioTimeMachineModelsProps = {
  projects: ProjectWithMeta[];
  demoVaults?: StudioVaultChronicle[];
  demoProjectLinks?: boolean;
  selectedVaultId?: string | null;
  onSelectVault?: (id: string) => void;
};

/** Studio Chronicle surface: Time Machine only (models live under the Models folder). */
export function StudioTimeMachineModels({
  projects,
  demoVaults,
  demoProjectLinks,
  selectedVaultId,
  onSelectVault,
}: StudioTimeMachineModelsProps) {
  return (
    <TimeMachineCockpit
      projects={projects}
      demoVaults={demoVaults}
      demoProjectLinks={demoProjectLinks}
      selectedVaultId={selectedVaultId}
      onSelectVault={onSelectVault}
    />
  );
}
