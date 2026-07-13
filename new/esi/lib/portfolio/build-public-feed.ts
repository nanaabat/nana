import type { ProfileMoment } from "@/types/profile";

export type PublicProjectSummary = {
  id: string;
  title: string;
  slug: string;
  state_count: number;
  last_state_at: string | null;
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
  const publicMoments = moments.filter(
    (m) => m.visibility === "public" || m.visibility === "followers" || m.visibility === "friends",
  );
  const projectMoments = publicProjects.map(projectToPortfolioMoment);
  return [...publicMoments, ...projectMoments].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
}

export function isSyntheticProjectMoment(id: string): boolean {
  return id.startsWith("public-project-") || id.startsWith("project-");
}
