import { cookies } from "next/headers";
import { userPaidDoudCampus } from "@/lib/doud-campus/access";
import {
  DOUD_CAMPUS_OPENED_COOKIE,
  campusAutomaticPath,
} from "@/lib/doud-campus/opening";

/** Paid campus members only. Null leaves the normal home alone. */
export async function automaticPathForCampusMember(
  userId: string | null | undefined,
): Promise<string | null> {
  if (!userId || !(await userPaidDoudCampus(userId))) return null;
  const jar = await cookies();
  const opened = jar.get(DOUD_CAMPUS_OPENED_COOKIE)?.value === "1";
  return campusAutomaticPath(opened);
}
