"use client";

import { StudioWorkspace } from "@/components/studio/StudioWorkspace";
import { TimeMachineCockpit } from "@/components/studio/TimeMachineCockpit";
import { useWorkspaceData } from "@/hooks/useWorkspaceData";
import { useEsiProfile } from "@/hooks/useEsiProfile";
import { planLimits } from "@/lib/constants/plans";
import type { PlanSlug } from "@/types/user";

const MOCK_PLAN: PlanSlug = "free";

export default function StudioPage() {
  const { projects } = useWorkspaceData();
  const { profile, privateMoments, postMoment, deleteMoment } = useEsiProfile(projects);
  const limits = planLimits[MOCK_PLAN];

  return (
    <div className="esi-studio-page">
      <TimeMachineCockpit projects={projects} />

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
