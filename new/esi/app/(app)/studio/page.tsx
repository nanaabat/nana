"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { StudioTimeMachineModels } from "@/components/studio/StudioTimeMachineModels";
import { useWorkspaceData } from "@/hooks/useWorkspaceData";

export default function StudioPage() {
  const searchParams = useSearchParams();
  const vaultFromUrl = searchParams.get("vault")?.trim() || null;
  const [selectedVaultId, setSelectedVaultId] = useState<string | null>(vaultFromUrl);
  const { projects } = useWorkspaceData();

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
    </div>
  );
}
