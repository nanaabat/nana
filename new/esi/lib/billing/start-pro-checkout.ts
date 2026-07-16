import type { BillingCycle } from "@/lib/pricing/tiers";

export type StartProCheckoutResult =
  | { ok: true; type: "stripe"; url: string }
  | { ok: true; type: "complimentary" }
  | { ok: false; message: string; code?: string };

/**
 * Start Individual Beta Test checkout. Invite code is optional (public GOS path).
 * When a complimentary invite is provided, activates without Stripe.
 */
export async function startProCheckout(params: {
  inviteCode?: string | null;
  billingCycle?: BillingCycle;
  product?: "gos" | "beta-test";
}): Promise<StartProCheckoutResult> {
  const inviteCode = params.inviteCode?.trim() ?? "";
  const product = params.product === "gos" ? "gos" : "beta-test";

  let complimentary = false;
  if (inviteCode) {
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
    invite_code: inviteCode || undefined,
    billing_cycle: product === "gos" ? "monthly" : params.billingCycle ?? "monthly",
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
