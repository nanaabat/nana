import { cookies } from "next/headers";
import { DOUD_CAMPUS_LINK_COOKIE, parseDoudCampusLinkId } from "@/lib/doud-campus/link-cookie";
import {
  getDoudCampusSignupByUserId,
  linkDoudCampusGoogle,
  type DoudCampusSignupRow,
} from "@/lib/db/doud-campus-signups";

/** Linked Google user first. Same-browser Join cookie second. Never school email == Google email. */
export async function resolveDoudCampusSignupForUser(user: {
  id: string;
  email: string;
}): Promise<DoudCampusSignupRow | null> {
  const linked = await getDoudCampusSignupByUserId(user.id);
  if (linked) return linked;

  const store = await cookies();
  const pending = parseDoudCampusLinkId(store.get(DOUD_CAMPUS_LINK_COOKIE)?.value);
  if (!pending) return null;
  return linkDoudCampusGoogle({
    signupId: pending,
    userId: user.id,
    googleEmail: user.email,
  });
}
