import { notFound } from "next/navigation";
import { PublicProfileView } from "@/components/feed/PublicProfileView";
import { getPublicProfileByHandle } from "@/lib/db/profiles";
import { getCurrentUser } from "@/lib/auth/session";
import { navUserPayloadFromUser } from "@/lib/auth/nav-user";

type PublicProfilePageProps = {
  params: Promise<{ handle: string }>;
};

export default async function PublicProfilePage({ params }: PublicProfilePageProps) {
  const { handle } = await params;
  const payload = await getPublicProfileByHandle(handle);

  if (!payload) notFound();

  const user = await getCurrentUser();
  const me = user ? navUserPayloadFromUser(user) : null;
  const isOwner = me?.ownerHandle.toLowerCase() === payload.profile.handle.toLowerCase();

  return (
    <PublicProfileView
      profile={{
        handle: payload.profile.handle,
        displayName: payload.profile.displayName,
        bio: payload.profile.bio,
        tagline: payload.profile.tagline,
        avatarUrl: payload.profile.avatarUrl ?? undefined,
      }}
      moments={payload.moments}
      publicProjects={payload.publicProjects}
      isOwner={isOwner}
    />
  );
}
