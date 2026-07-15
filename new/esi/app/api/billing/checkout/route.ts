import { getCurrentUser } from "@/lib/auth/session";
import { assertSameOrigin } from "@/lib/api/assert-same-origin";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import {
  assertBillingEnvForCheckout,
  assertCheckoutRateLimit,
} from "@/lib/billing/checkout-guards";
import {
  createBetaCheckoutSession,
  createBetaSubscriptionIntent,
} from "@/lib/billing/stripe";

export async function POST(request: Request) {
  const originBlock = assertSameOrigin(request);
  if (originBlock) return originBlock;

  const user = await getCurrentUser();
  if (!user?.email) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in first" });
  }

  const billingEnv = assertBillingEnvForCheckout();
  if (!billingEnv.ok) {
    return jsonError(request, 503, {
      code: billingEnv.code,
      message: billingEnv.message,
    });
  }

  try {
    assertCheckoutRateLimit({ request, userId: user.id });
  } catch {
    return jsonError(request, 429, {
      code: "checkout_rate_limited",
      message: "Too many checkout attempts. Wait a minute and try again.",
    });
  }

  let body: {
    invite_code?: string;
    billing_cycle?: "monthly" | "yearly";
    ui_mode?: "hosted" | "embedded" | "elements";
    address?: {
      country?: string;
      state?: string;
      postal_code?: string;
      line1?: string;
      line2?: string;
      city?: string;
    };
  };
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

  const billingCycle = body.billing_cycle === "yearly" ? "yearly" : "monthly";

  try {
    if (body.ui_mode === "elements") {
      const { clientSecret, subscriptionId, amountUsd } =
        await createBetaSubscriptionIntent({
          userId: user.id,
          email: user.email,
          inviteCode,
          billingCycle,
          address: body.address
            ? {
                country: body.address.country,
                state: body.address.state,
                postalCode: body.address.postal_code,
                line1: body.address.line1,
                line2: body.address.line2,
                city: body.address.city,
              }
            : undefined,
        });
      return jsonOk(request, {
        client_secret: clientSecret,
        subscription_id: subscriptionId,
        amount_usd: amountUsd,
      });
    }

    const { url, clientSecret } = await createBetaCheckoutSession({
      userId: user.id,
      email: user.email,
      inviteCode,
      billingCycle,
      uiMode: body.ui_mode === "embedded" ? "embedded" : "hosted",
    });
    return jsonOk(request, { url, client_secret: clientSecret });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "checkout_failed";
    console.error("[billing/checkout]", msg, err);
    if (msg.startsWith("invite_")) {
      return jsonError(request, 400, {
        code: msg,
        message:
          msg === "invite_required" || msg === "invite_invalid"
            ? "This invite code is not valid for beta access"
            : msg === "invite_complimentary_use_activate"
              ? "This code activates access without payment use Activate instead"
              : "This invite code is not valid for beta access",
      });
    }
    if (msg === "yearly_not_configured") {
      return jsonError(request, 503, {
        code: "yearly_not_configured",
        message: "Annual billing is not configured yet choose Monthly or contact support",
      });
    }
    if (msg === "checkout_rate_limited") {
      return jsonError(request, 429, {
        code: "checkout_rate_limited",
        message: "Too many checkout attempts. Wait a minute and try again.",
      });
    }
    return jsonError(request, 500, { code: "checkout_failed", message: "Could not start checkout" });
  }
}
