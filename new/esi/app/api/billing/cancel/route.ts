import { getCurrentUser } from "@/lib/auth/session";
import { assertSameOrigin } from "@/lib/api/assert-same-origin";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { cancelOrResumeUserSubscription } from "@/lib/billing/cancel-user-subscription";

export async function POST(request: Request) {
  const originBlock = assertSameOrigin(request);
  if (originBlock) return originBlock;

  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  let action: "cancel" | "resume" = "cancel";
  try {
    const body = (await request.json()) as { action?: string };
    if (body?.action === "resume") action = "resume";
  } catch {
    action = "cancel";
  }

  const result = await cancelOrResumeUserSubscription({ userId: user.id, action });
  if (!result.ok) {
    const status = result.code === "no_subscription" || result.code === "cannot_resume" ? 400 : 500;
    return jsonError(request, status, { code: result.code, message: result.message });
  }

  return jsonOk(request, {
    state: result.state,
    accessUntil: result.accessUntil,
  });
}
