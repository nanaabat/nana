"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { StudioWorkspace } from "@/components/studio/StudioWorkspace";
import { StudioTimeMachineModels } from "@/components/studio/StudioTimeMachineModels";
import { useWorkspaceData } from "@/hooks/useWorkspaceData";
import { useEsiProfile } from "@/hooks/useEsiProfile";
import { planLimits } from "@/lib/constants/plans";
import type { PlanSlug } from "@/types/user";

const MOCK_PLAN: PlanSlug = "free";

export default function StudioPage() {
  const searchParams = useSearchParams();
  const vaultFromUrl = searchParams.get("vault")?.trim() || null;
  const [selectedVaultId, setSelectedVaultId] = useState<string | null>(vaultFromUrl);
  const { projects } = useWorkspaceData();
  const { privateMoments, postMoment, deleteMoment } = useEsiProfile(projects);
  const limits = planLimits[MOCK_PLAN];

  useEffect(() => {
    if (vaultFromUrl) setSelectedVaultId(vaultFromUrl);
  }, [vaultFromUrl]);

  return (
    <div className="esi-studio-page">
      <StudioTimeMachineModels
        projects={projects}
        selectedVaultId={selectedVaultId}
        onSelectVault={setSelectedVaultId}
      />

      <StudioWorkspace
        projects={projects}
        privateMoments={privateMoments}
        plan={MOCK_PLAN}
        canCreateProject={projects.length < limits.projects}
        onPostMoment={postMoment}
        onDeleteMoment={deleteMoment}
      />
    </div>
  );
}
