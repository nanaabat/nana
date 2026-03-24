import { getCurrentUser } from "@/lib/auth/session";
import { navUserPayloadFromUser } from "@/lib/auth/nav-user";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getEffectiveOOOEntitlements } from "@/lib/ooo/entitlements";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  const entitlements = await getEffectiveOOOEntitlements(user.id);
  return jsonOk(request, navUserPayloadFromUser(user, entitlements));
}
