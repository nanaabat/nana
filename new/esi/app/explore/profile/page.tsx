import { redirect } from "next/navigation";
import { Ii1DesktopShell } from "@/components/feed/Ii1DesktopShell";
import { Ii1ProfileView } from "@/components/feed/Ii1ProfileView";
import { getCurrentUser } from "@/lib/auth/session";
import { ensureProfileForUser, getProfileByUserId } from "@/lib/db/profiles";
import { isPlaceholderProfileHandle } from "@/lib/utils/slug";

export const dynamic = "force-dynamic";

/** Owner profile entry — every signed-in account lands on their hybrid II.I profile. */
export default async function ExploreProfilePage() {
  const user = await getCurrentUser();
  if (user) {
    await ensureProfileForUser(user);
    const row = await getProfileByUserId(user.id);
    if (row?.handle && !isPlaceholderProfileHandle(row.handle)) {
      redirect(`/u/${row.handle}`);
    }
    if (row?.handle) {
      redirect(`/u/${row.handle}`);
    }
  }

  return (
    <Ii1DesktopShell active="profile">
      <Ii1ProfileView demo isOwner={false} />
    </Ii1DesktopShell>
  );
}
