"use client";

import Link from "next/link";
import { MomentComposer } from "@/components/feed/MomentComposer";
import { MomentsFeed } from "@/components/feed/MomentsFeed";
import { ProjectList } from "@/components/projects/ProjectList";
import { StudioChronicle } from "@/components/studio/StudioChronicle";
import { planLimits } from "@/lib/constants/plans";
import type { PostMomentInput } from "@/hooks/useEsiProfile";
import type { PrivateProfile } from "@/types/profile";
import type { PlanSlug } from "@/types/user";
import type { ProjectWithMeta } from "@/types/project";

const CAPABILITIES = [
  {
    title: "Every save captured",
    body: "Pair Esi Desktop or upload commits on web — each save becomes a state.",
    href: "/download/desktop",
    status: "Live",
  },
  {
    title: "Version timeline",
    body: "Scrub your Chronicle — every commit listed with compare and restore.",
    href: "/projects",
    status: "Live",
  },
  {
    title: "Branch & compare",
    body: "Open two states side by side and read lineage between moments.",
    href: "/projects",
    status: "Live",
  },
  {
    title: "Restore any moment",
    body: "Mark a state current — your vault remembers which moment is active.",
    href: "/projects",
    status: "Live",
  },
  {
    title: "Live collaborate",
    body: "Shared vault watch + desktop pairing — team lanes on the roadmap.",
    href: "/studio",
    status: "Next",
  },
  {
    title: "Merge workflows",
    body: "Lineage metadata today; merge room ships with OOO entitlements.",
    href: "/studio",
    status: "Next",
  },
] as const;

type StudioWorkspaceProps = {
  projects: ProjectWithMeta[];
  privateProfile: PrivateProfile;
  privateMoments: import("@/types/profile").ProfileMoment[];
  plan: PlanSlug;
  onPostMoment: (input: PostMomentInput) => void | Promise<void>;
  onDeleteMoment: (id: string) => void;
};

export function StudioWorkspace({
  projects,
  privateProfile,
  privateMoments,
  plan,
  onPostMoment,
  onDeleteMoment,
}: StudioWorkspaceProps) {
  const limits = planLimits[plan];
  const canCreateProject = projects.length < limits.projects;

  return (
    <div className="esi-studio flex flex-col gap-10">
      <section className="esi-studio__intro">
        <p className="esi-studio__eyebrow">Private studio</p>
        <h2 className="esi-studio__title">Behind the scenes</h2>
        <p className="esi-studio__lede">{privateProfile.studioNote}</p>
        <div className="esi-studio__actions">
          <Link href="/projects/new" className="esi-studio__cta">
            Link new vault
          </Link>
          <Link href="/download/desktop" className="esi-studio__cta esi-studio__cta--ghost">
            Pair desktop folder
          </Link>
        </div>
      </section>

      <StudioChronicle projects={projects} />

      <section className="esi-studio__capabilities" aria-labelledby="esi-capabilities-heading">
        <h3 id="esi-capabilities-heading" className="esi-studio__section-title">
          What Esi does — and where to do it
        </h3>
        <div className="esi-studio__cap-grid">
          {CAPABILITIES.map((cap) => (
            <article key={cap.title} className="esi-studio__cap-card">
              <div className="esi-studio__cap-head">
                <h4>{cap.title}</h4>
                <span className={`esi-studio__cap-status esi-studio__cap-status--${cap.status.toLowerCase()}`}>
                  {cap.status}
                </span>
              </div>
              <p>{cap.body}</p>
              <Link href={cap.href} className="esi-studio__cap-link">
                Open →
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section className="esi-studio__vaults">
        <ProjectList
          projects={projects}
          canCreateProject={canCreateProject}
          createProjectHref="/projects/new"
        />
      </section>

      <section className="esi-studio__private-feed" aria-labelledby="esi-private-moments-heading">
        <h3 id="esi-private-moments-heading" className="esi-studio__section-title">
          Private moments
        </h3>
        <p className="esi-studio__section-sub">
          Setup shots, works-in-progress, and vault notes — not on your public feed.
        </p>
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
