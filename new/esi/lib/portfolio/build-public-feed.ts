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
  /** How many child vaults point at this one via fork_parent_id. */
  forkCount?: number;
  /** Alias used by engagement ranking helpers. */
  fork_count?: number;
  star_count?: number;
  share_count?: number;
  trace_count?: number;
  public_page_visits?: number;
  vault_world?: string | null;
  /** Host tool from fork_package when Open Exact tip is present (e.g. rhino). */
  forkHostTool?: string | null;
  /** True when fork_package has tip artifact for Open Exact in the source CAD host. */
  openExactReady?: boolean;
  /** Vault viewcard: last Seal studio still or owner still/video. */
  cover_preview_url?: string | null;
  /** image (default) or video. */
  cover_media_kind?: "image" | "video" | null;
  cover_mime?: string | null;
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
  _publicProjects: PublicProjectSummary[],
): ProfileMoment[] {
  const publicMoments = moments.filter(
    (m) => m.visibility === "public" || m.visibility === "followers" || m.visibility === "friends",
  );
  // Do not synthesize caption-only vault tiles into Posts (black "timeline starting" cards).
  // Vaults stay on Pins; real media moments already cover published work.
  return [...publicMoments].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function isSyntheticProjectMoment(id: string): boolean {
  return id.startsWith("public-project-") || id.startsWith("project-");
}
