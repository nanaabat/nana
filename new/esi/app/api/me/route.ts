import { getCurrentUser } from "@/lib/auth/session";
import { navUserPayloadFromUser } from "@/lib/auth/nav-user";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getEffectiveOOOEntitlements } from "@/lib/ooo/entitlements";
import { listProjectsForUser } from "@/lib/db/projects";
import { getProfileByUserId } from "@/lib/db/profiles";
import { resolvePlanForUser } from "@/lib/billing/resolve-plan";
import { planStorageBytes } from "@/lib/constants/plans";
import { stitchTesterUserId } from "@/lib/db/beta-engagement";
import { planHasTimeMachineMark } from "@/lib/billing/time-machine-mark";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  if (user.email) {
    void stitchTesterUserId({ email: user.email, userId: user.id });
  }

  const entitlements = await getEffectiveOOOEntitlements(user.id);
  const plan = await resolvePlanForUser(user.id, user.email);
  const projects = await listProjectsForUser(user.id).catch(() => []);
  const storageUsedBytes = projects.reduce((sum, p) => sum + Number(p.storage_bytes || 0), 0);
  const storageLimitBytes = planStorageBytes[plan];
  const profile = await getProfileByUserId(user.id).catch(() => null);
  const avatarUrl = profile?.avatar_url?.trim() || null;
  const profileDisplayName = profile?.display_name?.trim() || "";

  const nav = navUserPayloadFromUser(user, entitlements);

  return jsonOk(request, {
    ...nav,
    id: user.id,
    displayName: profileDisplayName || nav.displayName,
    handle: profile?.handle ?? nav.ownerHandle,
    avatarUrl,
    plan,
    timeMachineMark: planHasTimeMachineMark(plan),
    usage: {
      storage_used_bytes: storageUsedBytes,
      storage_limit_bytes: storageLimitBytes,
    },
  });
}
