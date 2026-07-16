import { getCurrentUser } from "@/lib/auth/session";
import { assertSameOrigin } from "@/lib/api/assert-same-origin";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import {
  assertBillingEnvForCheckout,
  assertBillingEnvForGosCheckout,
  assertCheckoutRateLimit,
} from "@/lib/billing/checkout-guards";
import {
  createBetaCheckoutSession,
  createBetaSubscriptionIntent,
  createGosCoreCheckoutSession,
  createGosSubscriptionIntent,
  createTeamsCoreCheckoutSession,
  createTeamsCoreSubscriptionIntent,
} from "@/lib/billing/stripe";
import type { CheckoutProduct } from "@/lib/pricing/tiers";

function parseProduct(raw: string | undefined): CheckoutProduct {
  if (raw === "gos") return "gos";
  if (raw === "teams-core") return "teams-core";
  return "beta-test";
}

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

  // Public Beta Test / GOS: invite optional. Codes still work when provided.
  const inviteCode = body.invite_code?.trim() || undefined;
  const product = parseProduct(body.product);
  const billingCycle =
    product === "gos" || product === "teams-core"
      ? "monthly"
      : body.billing_cycle === "yearly"
        ? "yearly"
        : "monthly";

  if (product === "gos" || product === "teams-core") {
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
    if (product === "teams-core") {
      if (body.ui_mode === "elements") {
        const { clientSecret, subscriptionId, amountUsd } =
          await createTeamsCoreSubscriptionIntent({
            userId: user.id,
            email: user.email,
            address,
          });
        return jsonOk(request, {
          client_secret: clientSecret,
          subscription_id: subscriptionId,
          amount_usd: amountUsd,
          product: "teams-core",
        });
      }
      const { url, clientSecret } = await createTeamsCoreCheckoutSession({
        userId: user.id,
        email: user.email,
        uiMode: body.ui_mode === "embedded" ? "embedded" : "hosted",
      });
      return jsonOk(request, { url, client_secret: clientSecret, product: "teams-core" });
    }

    if (product === "gos") {
      if (body.ui_mode === "elements") {
        const { clientSecret, subscriptionId, amountUsd } = await createGosSubscriptionIntent({
          userId: user.id,
          email: user.email,
          inviteCode,
          address,
        });
        return jsonOk(request, {
          client_secret: clientSecret,
          subscription_id: subscriptionId,
          amount_usd: amountUsd,
          product: "gos",
        });
      }
      const { url, clientSecret } = await createGosCoreCheckoutSession({
        userId: user.id,
        email: user.email,
        uiMode: body.ui_mode === "embedded" ? "embedded" : "hosted",
      });
      return jsonOk(request, { url, client_secret: clientSecret, product: "gos" });
    }

    if (body.ui_mode === "elements") {
      const { clientSecret, subscriptionId, amountUsd } =
        await createBetaSubscriptionIntent({
          userId: user.id,
          email: user.email,
          inviteCode,
          billingCycle,
          address,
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
          msg === "invite_invalid"
            ? "This invite code is not valid"
            : msg === "invite_complimentary_use_activate"
              ? "This code activates access without payment use Activate instead"
              : "This invite code is not valid",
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
