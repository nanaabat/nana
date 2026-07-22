import { getCurrentUser } from "@/lib/auth/session";
import { assertSameOrigin } from "@/lib/api/assert-same-origin";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import {
  assertBillingEnvForCheckout,
  assertBillingEnvForGosCheckout,
  assertCheckoutRateLimit,
} from "@/lib/billing/checkout-guards";
import { createIndividualSubscriptionIntent } from "@/lib/billing/individual-stripe";
import {
  createTeamsCheckoutSession,
  createTeamsSubscriptionIntent,
} from "@/lib/billing/stripe";
import { isIndividualPlanId } from "@/lib/pricing/individual-plans";
import { isTeamsPlanId } from "@/lib/pricing/teams-plans";
import {
  normalizeCheckoutProduct,
  parseCheckoutProduct,
  type CheckoutProduct,
} from "@/lib/pricing/checkout-product";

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
    product?: CheckoutProduct;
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

  const inviteCode = body.invite_code?.trim() || undefined;
  const product = normalizeCheckoutProduct(parseCheckoutProduct(body.product));
  const billingCycle = "monthly";

  if (!isTeamsPlanId(product)) {
    const gosEnv = assertBillingEnvForGosCheckout();
    if (!gosEnv.ok) {
      return jsonError(request, 503, {
        code: gosEnv.code,
        message: gosEnv.message,
      });
    }
  }

  const address = body.address
    ? {
        country: body.address.country,
        state: body.address.state,
        postalCode: body.address.postal_code,
        line1: body.address.line1,
        line2: body.address.line2,
        city: body.address.city,
      }
    : undefined;

  try {
    if (isTeamsPlanId(product)) {
      if (body.ui_mode === "elements") {
        const { clientSecret, subscriptionId, amountUsd } =
          await createTeamsSubscriptionIntent({
            userId: user.id,
            email: user.email,
            planId: product,
            inviteCode,
            address,
          });
        return jsonOk(request, {
          client_secret: clientSecret,
          subscription_id: subscriptionId,
          amount_usd: amountUsd,
          product,
        });
      }
      const { url, clientSecret } = await createTeamsCheckoutSession({
        userId: user.id,
        email: user.email,
        planId: product,
        inviteCode,
        uiMode: body.ui_mode === "embedded" ? "embedded" : "hosted",
      });
      return jsonOk(request, { url, client_secret: clientSecret, product });
    }

    if (isIndividualPlanId(product)) {
      const { clientSecret, subscriptionId, amountUsd, collectionMode, firstMonthFree } =
        await createIndividualSubscriptionIntent({
          userId: user.id,
          email: user.email,
          planId: product,
          inviteCode,
          address,
        });
      return jsonOk(request, {
        client_secret: clientSecret,
        subscription_id: subscriptionId,
        amount_usd: amountUsd,
        collection_mode: collectionMode,
        first_month_free: firstMonthFree,
        product,
        billing_cycle: billingCycle,
      });
    }

    return jsonError(request, 400, {
      code: "unknown_product",
      message: "Unknown checkout product",
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "checkout_failed";
    console.error("[billing/checkout]", msg, err);
    if (msg.startsWith("invite_")) {
      const reason = msg.replace(/^invite_/, "");
      return jsonError(request, 400, {
        code: msg,
        message:
          reason === "missing"
            ? "Enter a valid invite code to continue"
            : reason === "wrong_tier"
              ? "This invite code is for a different plan"
              : reason === "complimentary_use_activate"
                ? "This code activates access without payment use Activate instead"
                : "This invite code is not valid",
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
