import type { BillingCycle, CheckoutProduct } from "@/lib/pricing/tiers";

export type StartProCheckoutResult =
  | { ok: true; type: "stripe"; url: string }
  | { ok: true; type: "complimentary" }
  | { ok: false; message: string; code?: string };

function normalizeProduct(product?: CheckoutProduct): CheckoutProduct {
  if (product === "gos" || product === "teams-core") return product;
  return "beta-test";
}

/**
 * Start checkout for Beta Test, GOS, or Teams Core.
 * Invite codes are optional (Beta / GOS). Teams Core is pay-only.
 */
export async function startProCheckout(params: {
  inviteCode?: string | null;
  billingCycle?: BillingCycle;
  product?: CheckoutProduct;
}): Promise<StartProCheckoutResult> {
  const inviteCode = params.inviteCode?.trim() ?? "";
  const product = normalizeProduct(params.product);
  const payOnly = product === "gos" || product === "teams-core";

  let complimentary = false;
  if (inviteCode && !payOnly) {
    try {
      const res = await fetch(`/api/invite/validate?code=${encodeURIComponent(inviteCode)}`);
      const data = await res.json();
      complimentary = Boolean(data.valid && data.complimentary);
      if (!data.valid) {
        return { ok: false, message: "This invite code is not valid", code: "invite_invalid" };
      }
    } catch {
      return { ok: false, message: "Could not validate invite code" };
    }
  }

  const endpoint = complimentary ? "/api/billing/activate-invite" : "/api/billing/checkout";
  const body = {
    invite_code: payOnly ? undefined : inviteCode || undefined,
    billing_cycle: payOnly ? "monthly" : params.billingCycle ?? "monthly",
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
