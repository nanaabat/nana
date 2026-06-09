"use client";

import Link from "next/link";
import { MomentComposer } from "@/components/feed/MomentComposer";
import { MomentsFeed } from "@/components/feed/MomentsFeed";
import { VaultQuickGrid } from "@/components/workspace/VaultQuickGrid";
import type { PostMomentInput } from "@/hooks/useEsiProfile";
import type { PlanSlug } from "@/types/user";
import type { ProjectWithMeta } from "@/types/project";

type StudioWorkspaceProps = {
  projects: ProjectWithMeta[];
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
    <div className="esi-studio-secondary flex flex-col gap-8">
      <section className="esi-workspace-section" aria-labelledby="vault-grid-heading">
        <div className="esi-workspace-section__head">
          <h3 id="vault-grid-heading" className="esi-workspace-section__title">
            Vaults
          </h3>
          <Link href="/projects" className="esi-workspace-section__link">
            Manage →
          </Link>
        </div>
        <VaultQuickGrid projects={projects} canCreate={canCreateProject} />
      </section>

      <details className="esi-studio-secondary__drawer">
        <summary>Behind the scenes · private moments</summary>
        <div className="esi-studio-secondary__drawer-body">
          <MomentComposer
            visibility="private"
            projects={projects.map((p) => ({ id: p.id, title: p.title }))}
            onPost={onPostMoment}
          />
          <MomentsFeed
            moments={privateMoments}
            emptyTitle="No private moments yet"
            emptyBody="WIP shots and studio notes — not on your portfolio."
            onDelete={onDeleteMoment}
          />
        </div>
      </details>
    </div>
  );
}
