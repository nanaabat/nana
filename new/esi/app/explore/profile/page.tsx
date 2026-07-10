import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { ensureProfileForUser, getProfileByUserId } from "@/lib/db/profiles";

export const dynamic = "force-dynamic";

/** Owner profile — always the real signed-in account (no demo). */
export default async function ExploreProfilePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/explore/profile");
  }

  await ensureProfileForUser(user);
  const row = await getProfileByUserId(user.id);
  if (!row?.handle) {
    redirect("/welcome?next=/explore/profile");
  }

  redirect(`/u/${row.handle}`);
}
