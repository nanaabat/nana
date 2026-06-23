import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { insertWaitlistSignup } from "@/lib/db/waitlist";
import { pricingTiers, type PricingTierId } from "@/lib/pricing/tiers";

const WAITLIST_TIERS = new Set<PricingTierId>(
  Object.values(pricingTiers)
    .filter((t) => t.status === "coming_soon")
    .map((t) => t.id)
);

export async function POST(request: Request) {
  let body: { tier?: string; email?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const tier = body.tier?.trim() as PricingTierId | undefined;
  if (!tier || !WAITLIST_TIERS.has(tier)) {
    return jsonError(request, 400, {
      code: "invalid_tier",
      message: "This tier is not open for waitlist signup",
    });
  }

  const user = await getCurrentUser();
  const email = (body.email?.trim() || user?.email || "").toLowerCase();
  if (!email) {
    return jsonError(request, 400, {
      code: "email_required",
      message: "Email is required",
    });
  }

  const result = await insertWaitlistSignup({ email, tier, userId: user?.id });
  if (!result.ok) {
    if (result.reason === "duplicate") {
      return jsonOk(request, { ok: true, already_registered: true });
    }
    return jsonError(request, 503, {
      code: "not_configured",
      message: "Waitlist is not configured yet",
    });
  }

  return jsonOk(request, { ok: true });
}
