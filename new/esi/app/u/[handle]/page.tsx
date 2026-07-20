import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicProfileView } from "@/components/feed/PublicProfileView";
import { getCurrentUser } from "@/lib/auth/session";
import {
  enrichMomentsWithEngagement,
  getProfileEngagementReceived,
  listLikedIds,
  listSavedIds,
} from "@/lib/db/ii1-engagement";
import { getPublicPulseSummary } from "@/lib/db/public-pulse";
import {
  getProfileByHandle,
  getProfileByUserId,
  listPublicMomentsForUser,
  listPublicProjectsForUser,
  filterMomentsForViewer,
} from "@/lib/db/profiles";
import { emptySocialCounts, getSocialCountsForUser, getViewerEdgeState } from "@/lib/db/social-edges";
import "@/app/signup-chronicle.css";
import "@/app/ii1-feed.css";

type PageProps = { params: Promise<{ handle: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { handle } = await params;
  const row = await getProfileByHandle(handle);
  if (!row) return { title: "Profile · Esi" };
  return {
    title: `@${row.handle} · ${row.display_name} · Esi`,
    description: row.tagline || row.bio,
  };
}

export default async function PublicProfilePage({ params }: PageProps) {
  const { handle } = await params;
  const user = await getCurrentUser();

  let row = await getProfileByHandle(handle);
  // Owner can view their own profile even before onboarding_complete
  if (!row && user) {
    const own = await getProfileByUserId(user.id);
    if (own && own.handle.toLowerCase() === handle.toLowerCase()) {
      row = own;
    }
  }
  if (!row) notFound();

  const isOwner = user?.id === row.user_id;

  const [momentsRaw, publicProjects, socialCounts, engagementReceived] = await Promise.all([
    listPublicMomentsForUser(row.user_id),
    listPublicProjectsForUser(row.user_id),
    getSocialCountsForUser(row.user_id).catch(() => emptySocialCounts()),
    getProfileEngagementReceived(row.user_id).catch(() => ({
      likesReceived: 0,
      savesReceived: 0,
      repostsReceived: 0,
      forksReceived: 0,
    })),
  ]);

  let pulse = null;
  if (row.pulse_public || isOwner) {
    try {
      pulse = await getPublicPulseSummary(row.user_id);
    } catch {
      pulse = null;
    }
  }

  let initialSavedIds: string[] = [];
  let initialLikedIds: string[] = [];
  let viewerFollowing = false;
  let viewerStance = null as Awaited<ReturnType<typeof getViewerEdgeState>>["stance"];
  if (user) {
    try {
      [initialSavedIds, initialLikedIds] = await Promise.all([
        listSavedIds(user.id),
        listLikedIds(user.id),
      ]);
    } catch {
      // tables may not exist yet
    }
    if (!isOwner) {
      try {
        const state = await getViewerEdgeState(user.id, row.user_id);
        viewerFollowing = state.following;
        viewerStance = state.stance;
      } catch {
        // social table may not exist yet
      }
    }
  }

  const filtered = filterMomentsForViewer(momentsRaw, {
    ownerUserId: row.user_id,
    viewerUserId: user?.id ?? null,
    viewerFollowing: isOwner || viewerFollowing,
    viewerIsFriend: isOwner || viewerStance === "friend",
  });

  const moments = await enrichMomentsWithEngagement(filtered);

  return (
    <PublicProfileView
      profile={{
        handle: row.handle,
        displayName: row.display_name,
        bio: row.bio,
        tagline: row.tagline,
        avatarUrl: row.avatar_url ?? undefined,
        pulseNote: row.pulse_note || undefined,
        avatarObjectPosition: row.avatar_object_position || "50% 50%",
      }}
      privateProfile={
        isOwner
          ? {
              studioNote: row.studio_note,
              defaultVaultVisibility: row.default_vault_visibility,
              pulsePublic: row.pulse_public,
            }
          : undefined
      }
      moments={moments}
      publicProjects={publicProjects}
      isOwner={isOwner}
      pulsePublic={row.pulse_public}
      pulse={pulse}
      initialSavedIds={initialSavedIds}
      initialLikedIds={initialLikedIds}
      pinnedProjectIds={row.pinned_project_ids ?? []}
      socialCounts={socialCounts}
      engagementReceived={engagementReceived}
      viewerFollowing={viewerFollowing}
      viewerStance={viewerStance}
      canRelate={Boolean(user) && !isOwner}
      viewerSignedIn={Boolean(user)}
    />
  );
}
