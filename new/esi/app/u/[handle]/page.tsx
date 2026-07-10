import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicProfileView } from "@/components/feed/PublicProfileView";
import { getCurrentUser } from "@/lib/auth/session";
import { getPublicPulseSummary } from "@/lib/db/public-pulse";
import {
  getProfileByHandle,
  listPublicMomentsForUser,
  listPublicProjectsForUser,
} from "@/lib/db/profiles";
import "@/app/signup-chronicle.css";
import "@/app/ii-i-public.css";

type PageProps = { params: Promise<{ handle: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { handle } = await params;
  const row = await getProfileByHandle(handle);
  if (!row) return { title: "Profile · II.I" };
  return {
    title: `@${row.handle} · ${row.display_name} · II.I`,
    description: row.tagline || row.bio || "Person. Process. Becoming.",
  };
}

export default async function PublicProfilePage({ params }: PageProps) {
  const { handle } = await params;
  const row = await getProfileByHandle(handle);
  if (!row) notFound();

  const user = await getCurrentUser();
  const isOwner = user?.id === row.user_id;

  const [moments, publicProjects] = await Promise.all([
    listPublicMomentsForUser(row.user_id),
    listPublicProjectsForUser(row.user_id),
  ]);

  let pulse = null;
  if (row.pulse_public || isOwner) {
    try {
      pulse = await getPublicPulseSummary(row.user_id);
    } catch {
      pulse = null;
    }
  }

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
    />
  );
}
