"use client";

import { OooHistoryWorkspace } from "@/components/chronicle/OooHistoryWorkspace";
import { useWorkspaceData } from "@/hooks/useWorkspaceData";
import { useEsiProfile } from "@/hooks/useEsiProfile";

export default function StudioHistoryPage() {
  const { projects } = useWorkspaceData();
  const { privateMoments, postMoment, deleteMoment } = useEsiProfile(projects);

  return (
    <div className="esi-studio-page">
      <OooHistoryWorkspace
        projects={projects}
        privateMoments={privateMoments}
        onPostMoment={postMoment}
        onDeleteMoment={deleteMoment}
      />
    </div>
  );
}
