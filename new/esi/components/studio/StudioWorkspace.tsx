"use client";

import Link from "next/link";
import { MomentComposer } from "@/components/feed/MomentComposer";
import { MomentsFeed } from "@/components/feed/MomentsFeed";
import { StudioChronicle } from "@/components/studio/StudioChronicle";
import { VaultQuickGrid } from "@/components/workspace/VaultQuickGrid";
import type { PostMomentInput } from "@/hooks/useEsiProfile";
import type { PrivateProfile } from "@/types/profile";
import type { PlanSlug } from "@/types/user";
import type { ProjectWithMeta } from "@/types/project";

type StudioWorkspaceProps = {
  projects: ProjectWithMeta[];
  privateProfile: PrivateProfile;
  privateMoments: import("@/types/profile").ProfileMoment[];
  plan: PlanSlug;
  canCreateProject: boolean;
  onPostMoment: (input: PostMomentInput) => void | Promise<void>;
  onDeleteMoment: (id: string) => void;
};

export function StudioWorkspace({
  projects,
  privateMoments,
  canCreateProject,
  onPostMoment,
  onDeleteMoment,
}: StudioWorkspaceProps) {
  return (
    <div className="esi-studio flex flex-col gap-8">
      <StudioChronicle projects={projects} />

      <section className="esi-workspace-section" aria-labelledby="vault-grid-heading">
        <div className="esi-workspace-section__head">
          <h3 id="vault-grid-heading" className="esi-workspace-section__title">
            Your vaults
          </h3>
          <Link href="/projects" className="esi-workspace-section__link">
            Manage all →
          </Link>
        </div>
        <VaultQuickGrid projects={projects} canCreate={canCreateProject} />
      </section>

      <section className="esi-studio__private-feed" aria-labelledby="esi-private-moments-heading">
        <div className="esi-workspace-section__head">
          <h3 id="esi-private-moments-heading" className="esi-workspace-section__title">
            Behind the scenes
          </h3>
          <p className="esi-studio__section-sub" style={{ margin: 0 }}>
            Private notes and WIP — never on your portfolio.
          </p>
        </div>
        <MomentComposer
          visibility="private"
          projects={projects.map((p) => ({ id: p.id, title: p.title }))}
          onPost={onPostMoment}
        />
        <MomentsFeed
          moments={privateMoments}
          emptyTitle="No private moments yet"
          emptyBody="Capture how you work — photos, clips, and notes stay in your studio."
          onDelete={onDeleteMoment}
        />
      </section>
    </div>
  );
}
