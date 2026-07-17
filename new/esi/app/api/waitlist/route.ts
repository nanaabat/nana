import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { insertWaitlistSignup } from "@/lib/db/waitlist";
import { sendWaitlistNotify } from "@/lib/email/send-waitlist-notify";
import { isResendConfigured } from "@/lib/email/resend";
import { normalizeWaitlistTierId } from "@/lib/pricing/waitlist-content";
import type { PricingTierId } from "@/lib/pricing/tiers";

function isValidEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const rawTier = typeof record.tier === "string" ? record.tier.trim() : "";
  const rawEmail = typeof record.email === "string" ? record.email.trim() : "";
  const tier = normalizeWaitlistTierId(rawTier) as PricingTierId | null;
  if (!tier) {
    return jsonError(request, 400, {
      code: "invalid_tier",
      message: "This tier is not open for waitlist signup",
    });
  }

  const user = await getCurrentUser();
  const email = (rawEmail || user?.email || "").trim().toLowerCase();
  if (!isValidEmail(email)) {
    return jsonError(request, 400, {
      code: "invalid_email",
      message: "A valid email is required",
    });
  }
  if (
    !assertPublicIntakeRateLimit({
      request,
      email,
      kind: "pricing-waitlist",
      ipMaxPerMinute: 10,
      emailMaxPerMinute: 4,
    })
  ) {
    return jsonError(request, 429, {
      code: "rate_limited",
      message: "Too many waitlist requests. Try again shortly.",
    });
  }

  const result = await insertWaitlistSignup({ email, tier, userId: user?.id });
  if (!result.ok) {
    if (result.reason === "duplicate") {
      return jsonOk(request, { ok: true, already_registered: true });
    }
    if (result.reason === "not_configured") {
      return jsonError(request, 503, {
        code: "not_configured",
        message: "Waitlist is not configured yet",
      });
    }
    return jsonError(request, 502, {
      code: "db_error",
      message: "Could not save your waitlist signup. Please try again.",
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
