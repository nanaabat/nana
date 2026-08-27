import type { ProfileMoment } from "@/types/profile";
import type { Visibility } from "@/types/project";
import type { VaultDisplayMediaSource } from "@/lib/morpho/vault-display-media";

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
  /** Host tool from fork_package when Open Exact tip is present (e.g. rhino). */
  forkHostTool?: string | null;
  /** True when fork_package has tip artifact for Open Exact in the source CAD host. */
  openExactReady?: boolean;
  /** Raw owner cover ref (mm: / s3m:), before display resolve. */
  coverMediaUrl?: string | null;
  coverMediaKind?: "photo" | "video" | null;
  coverFromMomentId?: string | null;
  /** Resolved visual "in" for pins / feed vault cards. */
  displayMediaUrl?: string;
  displayMediaKind?: "photo" | "video";
  displayMediaSource?: VaultDisplayMediaSource;
};

export function projectToPortfolioMoment(p: PublicProjectSummary): ProfileMoment {
  const hasMedia = Boolean(p.displayMediaUrl?.trim());
  return {
    id: `public-project-${p.id}`,
    kind: "project",
    visibility: "public",
    caption:
      p.state_count > 0
        ? `${p.state_count} ${p.state_count === 1 ? "moment" : "moments"} on the timeline`
        : "Public vault",
    createdAt: p.last_state_at ?? new Date().toISOString(),
    projectId: p.id,
    projectTitle: p.title,
    stateCount: p.state_count,
    ...(hasMedia
      ? {
          mediaUrl: p.displayMediaUrl,
          mediaKind: p.displayMediaKind === "video" ? "video" : "photo",
        }
      : {}),
  };
}

/**
 * Public portfolio feed: real moments plus public vaults that have a visual "in".
 * Caption-only vault placeholders stay off the Posts grid (no black tiles).
 */
export function buildPublicPortfolioFeed(
  moments: ProfileMoment[],
  publicProjects: PublicProjectSummary[],
): ProfileMoment[] {
  const publicMoments = moments.filter(
    (m) => m.visibility === "public" || m.visibility === "followers" || m.visibility === "friends",
  );
  const projectMoments = publicProjects
    .filter((p) => (p.visibility ?? "public") === "public")
    .filter((p) => Boolean(p.displayMediaUrl?.trim()))
    .map(projectToPortfolioMoment);
  return [...publicMoments, ...projectMoments].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
}

export function isSyntheticProjectMoment(id: string): boolean {
  return id.startsWith("public-project-") || id.startsWith("project-");
}
