import { getCurrentUser } from "@/lib/auth/session";
import { listAccessibleProjectsForUser } from "@/lib/db/projects";
import { getProfileByUserId } from "@/lib/db/profiles";
import { ProjectsPageClient } from "@/components/projects/ProjectsPageClient";
import type { ProjectWithMeta } from "@/types/project";
import type { PlanSlug } from "@/types/user";
import { resolvePlanForUser } from "@/lib/billing/resolve-plan";

export const dynamic = "force-dynamic";

function joinedLabel(createdAt: string | null | undefined): string | null {
  if (!createdAt) return null;
  const t = Date.parse(createdAt);
  if (!Number.isFinite(t)) return null;
  const days = Math.max(0, Math.floor((Date.now() - t) / (24 * 60 * 60 * 1000)));
  if (days <= 0) return "Joined today";
  if (days === 1) return "Joined 1 day ago";
  return `Joined ${days} days ago`;
}

export default async function ProjectsPage() {
  const user = await getCurrentUser();
  let initialProjects: ProjectWithMeta[] = [];
  let plan: PlanSlug = "free";
  let profile: {
    handle?: string | null;
    displayName?: string | null;
    avatarUrl?: string | null;
    joinedLabel?: string | null;
    pinIds?: string[] | null;
  } | null = null;

  if (user) {
    try {
      plan = await resolvePlanForUser(user.id, user.email);
    } catch {
      plan = "free";
    }
    try {
      initialProjects = await listAccessibleProjectsForUser(user.id);
    } catch {
      initialProjects = [];
    }
    try {
      const p = await getProfileByUserId(user.id);
      if (p) {
        profile = {
          handle: p.handle,
          displayName: p.display_name || p.handle,
          avatarUrl: p.avatar_url,
          joinedLabel: joinedLabel(p.created_at),
          pinIds: p.pinned_project_ids ?? null,
        };
      }
    } catch {
      profile = null;
    }
  }

  return (
    <ProjectsPageClient
      initialProjects={initialProjects}
      initialPlan={plan}
      initialProfile={profile}
    />
  );
}
