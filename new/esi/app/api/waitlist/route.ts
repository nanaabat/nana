import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { insertWaitlistSignup } from "@/lib/db/waitlist";
import { sendWaitlistNotify } from "@/lib/email/send-waitlist-notify";
import { isResendConfigured } from "@/lib/email/resend";
import { pricingTiers, type PricingTierId } from "@/lib/pricing/tiers";

const WAITLIST_TIERS = new Set<PricingTierId>(
  Object.values(pricingTiers)
    .filter((t) => t.status === "coming_soon" && t.id !== "enterprise")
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

  if (isResendConfigured()) {
    const notify = await sendWaitlistNotify({ email, tier });
    if (!notify.ok) {
      console.error("[waitlist] admin notify failed", notify.reason);
    }
  }

  return jsonOk(request, { ok: true });
}
