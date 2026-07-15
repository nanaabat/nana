import { getCurrentUser } from "@/lib/auth/session";
import { assertSameOrigin } from "@/lib/api/assert-same-origin";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { checkLandingRateLimit, clientIpKey } from "@/lib/analytics/landing-security";
import { activateComplimentaryBetaAccess } from "@/lib/billing/activate-invite";

export async function POST(request: Request) {
  const originBlock = assertSameOrigin(request);
  if (originBlock) return originBlock;

  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in first" });
  }

  const ip = clientIpKey(request);
  if (!checkLandingRateLimit(`activate-invite:ip:${ip}`, 10)) {
    return jsonError(request, 429, {
      code: "rate_limited",
      message: "Too many attempts. Try again shortly.",
    });
  }
  if (!checkLandingRateLimit(`activate-invite:user:${user.id}`, 8)) {
    return jsonError(request, 429, {
      code: "rate_limited",
      message: "Too many attempts. Try again shortly.",
    });
  }

  let body: { invite_code?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const inviteCode = body.invite_code?.trim();
  if (!inviteCode) {
    return jsonError(request, 400, {
      code: "invite_required",
      message: "Invite code is required",
    });
  }

  try {
    await activateComplimentaryBetaAccess({ userId: user.id, inviteCode });
    return jsonOk(request, { activated: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "activate_failed";
    if (msg.startsWith("invite_")) {
      return jsonError(request, 400, {
        code: msg,
        message: "This invite code cannot activate complimentary access",
      });
    }
    return jsonError(request, 500, {
      code: "activate_failed",
      message: "Could not activate beta access",
    });
  }
}
