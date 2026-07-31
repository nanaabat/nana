import type { ProfileMoment } from "@/types/profile";
import type { Visibility } from "@/types/project";

export type PublicProjectSummary = {
  id: string;
  title: string;
  slug: string;
  state_count: number;
  last_state_at: string | null;
  visibility?: Visibility;
  /** Set when this vault is a fork of another project. */
  forkParentId?: string | null;
  /** Host tool from fork_package when Open Exact tip is present (e.g. rhino). */
  forkHostTool?: string | null;
  /** True when fork_package has tip artifact for Open Exact in the source CAD host. */
  openExactReady?: boolean;
};

export function projectToPortfolioMoment(p: PublicProjectSummary): ProfileMoment {
  return {
    id: `public-project-${p.id}`,
    kind: "project",
    visibility: "public",
    caption:
      p.state_count > 0
        ? `${p.state_count} ${p.state_count === 1 ? "moment" : "moments"} on the timeline`
        : "Public vault timeline starting",
    createdAt: p.last_state_at ?? new Date().toISOString(),
    projectId: p.id,
    projectTitle: p.title,
    stateCount: p.state_count,
  };
}

/** Single source for public portfolio feed dashboard + public profile stay in sync. */
export function buildPublicPortfolioFeed(
  moments: ProfileMoment[],
  publicProjects: PublicProjectSummary[],
): ProfileMoment[] {
  // Profile Posts are owned moments + public vaults only. Synthetic explore reshare
  // rows (`repost:`) must never appear on the owner's (or anyone's) profile Posts.
  const publicMoments = moments.filter(
    (m) =>
      !m.id.startsWith("repost:") &&
      (m.visibility === "public" || m.visibility === "followers" || m.visibility === "friends"),
  );
  // Never synthesize feed cards from private/unlisted owner-only vaults (e.g. private forks).
  const projectMoments = publicProjects
    .filter((p) => (p.visibility ?? "public") === "public")
    .map(projectToPortfolioMoment);
  return [...publicMoments, ...projectMoments].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
}

export function isSyntheticProjectMoment(id: string): boolean {
  return id.startsWith("public-project-") || id.startsWith("project-");
}
