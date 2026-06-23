import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import {
  createBetaCheckoutSession,
  isStripeConfigured,
} from "@/lib/billing/stripe";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user?.email) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in first" });
  }

  if (!isStripeConfigured()) {
    return jsonError(request, 503, {
      code: "stripe_not_configured",
      message: "Billing is not configured yet",
    });
  }

  let body: { invite_code?: string; billing_cycle?: "monthly" | "yearly" };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const inviteCode = body.invite_code?.trim();
  if (!inviteCode) {
    return jsonError(request, 400, {
      code: "invite_required",
      message: "Invite code is required for beta access",
    });
  }

  try {
    const { url } = await createBetaCheckoutSession({
      userId: user.id,
      email: user.email,
      inviteCode,
      billingCycle: body.billing_cycle === "yearly" ? "yearly" : "monthly",
    });
    return jsonOk(request, { url });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "checkout_failed";
    if (msg.startsWith("invite_")) {
      return jsonError(request, 400, {
        code: msg,
        message:
          msg === "invite_required" || msg === "invite_invalid"
            ? "This invite code is not valid for beta access"
            : msg === "invite_complimentary_use_activate"
              ? "This code activates access without payment — use Activate instead"
              : "This invite code is not valid for beta access",
      });
    }
    if (msg === "yearly_not_configured") {
      return jsonError(request, 503, {
        code: "yearly_not_configured",
        message: "Annual billing is not configured yet — choose Monthly or contact support",
      });
    }
    return jsonError(request, 500, { code: "checkout_failed", message: "Could not start checkout" });
  }
}
