import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { automaticPathForCampusMember } from "@/lib/doud-campus/opening-session";

/** Default app route. Campus members open Doud Campus once, then Vault verse. */
export default async function AppHomePage() {
  const user = await getCurrentUser();
  if (user) {
    const automatic = await automaticPathForCampusMember(user.id);
    if (automatic) redirect(automatic);
  }
  redirect("/workspace");
}
