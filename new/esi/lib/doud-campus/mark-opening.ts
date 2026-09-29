"use server";

import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth/session";
import { userPaidDoudCampus } from "@/lib/doud-campus/access";
import {
  DOUD_CAMPUS_OPENED_COOKIE,
  campusOpenedCookieOptions,
} from "@/lib/doud-campus/opening";

/** Remember that this member has seen the Doud Campus opening. */
export async function markDoudCampusOpening(): Promise<void> {
  const user = await getCurrentUser();
  if (!user || !(await userPaidDoudCampus(user.id))) return;
  const jar = await cookies();
  if (jar.get(DOUD_CAMPUS_OPENED_COOKIE)?.value === "1") return;
  jar.set(DOUD_CAMPUS_OPENED_COOKIE, "1", campusOpenedCookieOptions());
}
