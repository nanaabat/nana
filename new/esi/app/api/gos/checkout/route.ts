import { getCurrentUser } from "@/lib/auth/session";
import { assertSameOrigin } from "@/lib/api/assert-same-origin";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import {
  assertBillingEnvForGosCheckout,
  assertCheckoutRateLimit,
} from "@/lib/billing/checkout-guards";
import { createGosCoreCheckoutSession } from "@/lib/billing/stripe";
import { GOS_CORE_MONTHLY_USD, GOS_CORE_PRODUCT_KEY } from "@/lib/constants/gos";

/**
 * POST /api/gos/checkout
 * Public monthly GOS Core subscription. No beta invite code.
 */
export async function POST(request: Request) {
  const originBlock = assertSameOrigin(request);
  if (originBlock) return originBlock;

  const user = await getCurrentUser();
  if (!user?.email) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in first" });
  }

  const billingEnv = assertBillingEnvForGosCheckout();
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

  let body: { ui_mode?: "hosted" | "embedded" } = {};
  try {
    body = (await request.json()) as { ui_mode?: "hosted" | "embedded" };
  } catch {
    body = {};
  }

  try {
    const { url, clientSecret } = await createGosCoreCheckoutSession({
      userId: user.id,
      email: user.email,
      uiMode: body.ui_mode === "embedded" ? "embedded" : "hosted",
    });
    return jsonOk(request, {
      url,
      client_secret: clientSecret,
      product: GOS_CORE_PRODUCT_KEY,
      monthly_usd: GOS_CORE_MONTHLY_USD,
      invite_required: false,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "checkout_failed";
    console.error("[gos/checkout]", msg, err);
    if (msg === "gos_price_not_configured") {
      return jsonError(request, 503, {
        code: "gos_price_not_configured",
        message: "GOS monthly price is not configured",
      });
    }
    return jsonError(request, 500, {
      code: "checkout_failed",
      message: "Could not start GOS checkout",
    });
  }
}
