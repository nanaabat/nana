import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { PublicProfileView } from "@/components/feed/PublicProfileView";
import { getCurrentUser } from "@/lib/auth/session";
import { isVaultProductHost } from "@/lib/config/public-hosts";
import { titleForServingHost } from "@/lib/seo/doud-document-title";
import {
  enrichMomentsWithEngagement,
  listLikedIds,
  listSavedIds,
} from "@/lib/db/ii1-engagement";
import { getPublicPulseSummary } from "@/lib/db/public-pulse";
import {
  getProfileByHandle,
  getProfileByHandleAny,
  getProfileByUserId,
  listMomentsForUser,
  listPublicMomentsForUser,
  listTaggedMomentsForUser,
  listProfileProjectsForViewer,
  filterMomentsForViewer,
} from "@/lib/db/profiles";
import { emptySocialCounts, getSocialCountsForUser, getViewerEdgeState } from "@/lib/db/social-edges";
import { userHasTimeMachineMark } from "@/lib/billing/time-machine-mark";
import { ReservedBrandProfile } from "@/components/profile/ReservedBrandProfile";
import { isBrandProfileSignupHandle } from "@/lib/profile/brand-profile-signup";
import {
  isReservedBrandHandle,
  reservedBrandProfile,
} from "@/lib/profile/reserved-brand-profiles";
import "@/app/signup-chronicle.css";
import "@/app/ii1-feed.css";

type PageProps = { params: Promise<{ handle: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { handle } = await params;
  const host = (await headers()).get("host");
  const row = await getProfileByHandle(handle);
  const brand = reservedBrandProfile(handle);
  if (!row && brand) {
    return {
      title: titleForServingHost(host, `@${brand.handle} · ${brand.displayName}`),
      description: `@${brand.handle}`,
    };
  }
  if (!row) return { title: titleForServingHost(host, "Profile · Esi") };
  return {
    title: titleForServingHost(host, `@${row.handle} · ${row.display_name} · Esi`),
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
  // @esi and @doud are real profiles on II.I and Vault. A reserved placeholder
  // is only for a handle that has no row. aba stays on that placeholder.
  if (!row && isBrandProfileSignupHandle(handle)) {
    row = await getProfileByHandleAny(handle);
  }
  if (!row) {
    const brand = reservedBrandProfile(handle);
    if (brand && isReservedBrandHandle(handle)) {
      const hdrs = await headers();
      const host = hdrs.get("x-forwarded-host") || hdrs.get("host") || "";
      const surface = isVaultProductHost(host) ? "vault" : "ii1";
      return <ReservedBrandProfile profile={brand} surface={surface} />;
    }
    notFound();
  }

  const isOwner = user?.id === row.user_id;

  const [momentsRaw, taggedRaw, publicProjects, socialCounts, timeMachineMark] = await Promise.all([
    isOwner
      ? listMomentsForUser(row.user_id, { limit: 120 })
      : listPublicMomentsForUser(row.user_id),
    listTaggedMomentsForUser(row.user_id),
    listProfileProjectsForViewer(row.user_id, { viewerIsOwner: isOwner }),
    getSocialCountsForUser(row.user_id).catch(() => emptySocialCounts()),
    userHasTimeMachineMark(row.user_id, isOwner ? user?.email : null),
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
  const filteredTagged = taggedRaw.filter((m) => m.visibility === "public" || isOwner);

  const moments = await enrichMomentsWithEngagement(filtered);
  const taggedMoments = await enrichMomentsWithEngagement(filteredTagged);

  const hdrs = await headers();
  const host = hdrs.get("x-forwarded-host") || hdrs.get("host") || "";
  const surface = isVaultProductHost(host) ? "vault" : "ii1";

  return (
    <PublicProfileView
      surface={surface}
      profile={{
        handle: row.handle,
        displayName: row.display_name,
        bio: row.bio,
        tagline: row.tagline,
        avatarUrl: row.avatar_url ?? undefined,
        pulseNote: row.pulse_note || undefined,
        avatarObjectPosition: row.avatar_object_position || "50% 50%",
        timeMachineMark,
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
      taggedMoments={taggedMoments}
      publicProjects={publicProjects}
      isOwner={isOwner}
      pulsePublic={row.pulse_public}
      pulse={pulse}
      initialSavedIds={initialSavedIds}
      initialLikedIds={initialLikedIds}
      pinnedProjectIds={row.pinned_project_ids ?? []}
      socialCounts={socialCounts}
      viewerFollowing={viewerFollowing}
      viewerStance={viewerStance}
      canRelate={Boolean(user) && !isOwner}
      viewerSignedIn={Boolean(user)}
    />
  );
}
