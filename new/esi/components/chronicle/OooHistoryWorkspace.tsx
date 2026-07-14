"use client";

import { ChronicleVaultList } from "@/components/chronicle/ChronicleVaultList";
import { MomentComposer } from "@/components/feed/MomentComposer";
import { MomentsFeed } from "@/components/feed/MomentsFeed";
import type { PostMomentInput } from "@/hooks/useEsiProfile";
import type { ProjectWithMeta } from "@/types/project";

type OooHistoryWorkspaceProps = {
  projects: ProjectWithMeta[];
  privateMoments: import("@/types/profile").ProfileMoment[];
  onPostMoment: (input: PostMomentInput) => void | Promise<void>;
  onDeleteMoment: (id: string) => void;
};

/** OOO History surface: the list of vaults and their traces, plus private studio notes. */
export function OooHistoryWorkspace({
  projects,
  privateMoments,
  onPostMoment,
  onDeleteMoment,
}: OooHistoryWorkspaceProps) {
  return (
    <div className="esi-studio-secondary flex flex-col gap-8">
      <section className="esi-workspace-section" aria-labelledby="ooo-history-heading">
        <div className="esi-workspace-section__head">
          <h3 id="ooo-history-heading" className="esi-workspace-section__title">
            OOO History
          </h3>
        </div>
        <ChronicleVaultList projects={projects} />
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
            emptyBody="WIP shots and studio notes not on II.I."
            onDelete={onDeleteMoment}
          />
        </div>
      </details>
    </div>
  );
}
