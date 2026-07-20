import {
  checkoutProductRequiresInvite,
  isPayOnlyCheckoutProduct,
  normalizeCheckoutProduct,
  parseCheckoutProduct,
  type CheckoutProduct,
} from "@/lib/pricing/checkout-product";
import type { BillingCycle } from "@/lib/pricing/tiers";

export type StartProCheckoutResult =
  | { ok: true; type: "stripe"; url: string }
  | { ok: true; type: "complimentary" }
  | { ok: false; message: string; code?: string };

/**
 * Start checkout for Individual Pro ladder or Teams Core.
 * Pro is pay-only. Pro Beta / Pro+ / Plus require a valid invite code.
 */
export async function startProCheckout(params: {
  inviteCode?: string | null;
  billingCycle?: BillingCycle;
  product?: CheckoutProduct;
}): Promise<StartProCheckoutResult> {
  const inviteCode = params.inviteCode?.trim() ?? "";
  const product = normalizeCheckoutProduct(parseCheckoutProduct(params.product));
  const payOnly = isPayOnlyCheckoutProduct(product);
  const requiresInvite = checkoutProductRequiresInvite(product);

  if (requiresInvite && !inviteCode) {
    return {
      ok: false,
      message: "Enter a valid invite code to continue",
      code: "invite_missing",
    };
  }

  let complimentary = false;
  if (inviteCode && !payOnly) {
    try {
      const res = await fetch(
        `/api/invite/validate?code=${encodeURIComponent(inviteCode)}&product=${encodeURIComponent(product)}`
      );
      const data = await res.json();
      complimentary = Boolean(data.valid && data.complimentary);
      if (!data.valid) {
        return {
          ok: false,
          message:
            data.reason === "wrong_tier"
              ? "This invite code is for a different plan"
              : "This invite code is not valid",
          code: "invite_invalid",
        };
      }
    } catch {
      return { ok: false, message: "Could not validate invite code" };
    }
  }

  const endpoint = complimentary ? "/api/billing/activate-invite" : "/api/billing/checkout";
  const body = {
    invite_code: payOnly ? undefined : inviteCode || undefined,
    billing_cycle: "monthly" as const,
    product,
  };

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      return {
        ok: false,
        message: data.message ?? data.error ?? "Could not start checkout",
        code: data.code,
      };
    }
    if (complimentary) {
      return { ok: true, type: "complimentary" };
    }
    if (data.url) {
      return { ok: true, type: "stripe", url: data.url };
    }
    return { ok: false, message: "No checkout URL returned" };
  } catch {
    return { ok: false, message: "Network error" };
  }
}
