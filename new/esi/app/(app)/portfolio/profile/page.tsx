import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getProfileByUserId } from "@/lib/db/profiles";

/** Portfolio → public profile (II.I). */
export default async function PortfolioProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const profile = await getProfileByUserId(user.id);
  if (profile?.handle) {
    redirect(`/u/${profile.handle}`);
  }
  redirect("/portfolio/design");
}
