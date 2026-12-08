import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isDoudServing } from "@/lib/config/doud-domain-env";
import { titleForServingHost } from "@/lib/seo/doud-document-title";
import { Ii1LineSurface } from "@/components/feed/Ii1LineSurface";
import { getCurrentUser } from "@/lib/auth/session";
import { getProfileByUserId } from "@/lib/db/profiles";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import "@/app/ii1-feed.css";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const host = (await headers()).get("host");
  const doud = isDoudServing(host);
  return {
    title: titleForServingHost(host, "Line · II.I · Esi"),
    description: doud ? "Lines on Doud." : "Public Lines and private inbox on II.I",
  };
}

export default async function ExploreLinePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect(ii1WelcomeHref({ tab: "signin", next: "/explore/line" }));
  }
  const profile = await getProfileByUserId(user.id);
  if (!profile?.handle) {
    redirect("/account/profile");
  }

  return (
    <Ii1LineSurface
      profileHandle={profile.handle}
      viewerAvatarUrl={sanitizeAvatarUrl(profile.avatar_url)}
    />
  );
}
