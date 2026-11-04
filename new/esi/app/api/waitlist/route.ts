import { after } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { insertWaitlistSignup } from "@/lib/db/waitlist";
import { sendWaitlistNotify } from "@/lib/email/send-waitlist-notify";
import { isResendConfigured } from "@/lib/email/resend";
import { normalizeWaitlistTierId } from "@/lib/pricing/waitlist-content";
import { normalizeWaitlistRef, waitlistSharePath } from "@/lib/waitlist/referral";
import { waitlistDisplayPosition } from "@/lib/waitlist/display-position";
import { isMarketingWaitlistTierId } from "@/lib/waitlist/marketing-tiers";

export const maxDuration = 60;

function isValidEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function shareUrl(request: Request, code: string): string {
  const forwarded = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwarded || request.headers.get("host")?.trim();
  if (!host) return `${new URL(request.url).origin}${waitlistSharePath(code)}`;
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  return `${proto}://${host}${waitlistSharePath(code)}`;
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
  const tier = isMarketingWaitlistTierId(rawTier)
    ? rawTier
    : normalizeWaitlistTierId(rawTier);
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
      kind: isMarketingWaitlistTierId(tier) ? "marketing-waitlist" : "pricing-waitlist",
      ipMaxPerMinute: 10,
      emailMaxPerMinute: 4,
    })
  ) {
    return jsonError(request, 429, {
      code: "rate_limited",
      message: "Too many waitlist requests. Try again shortly.",
    });
  }

  const result = await insertWaitlistSignup({
    email,
    tier,
    userId: user?.id,
    referredBy: normalizeWaitlistRef(record.ref),
  });
  if (!result.ok) {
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

  if (isResendConfigured() && !result.join.alreadyRegistered) {
    const notice = { email, tier };
    after(async () => {
      try {
        const notify = await sendWaitlistNotify(notice);
        if (!notify.ok) {
          console.error("[waitlist] admin notify failed", notify.reason);
        }
      } catch {
        console.error("[waitlist] admin notify failed");
      }
    });
  }

  const display_number = waitlistDisplayPosition({
    ordinal: result.join.queueOrdinal,
    email,
    tier,
  });

  return jsonOk(request, {
    ok: true,
    display_number,
    position: display_number,
    referral_code: result.join.referralCode,
    share_url: shareUrl(request, result.join.referralCode),
    ...(result.join.alreadyRegistered ? { already_registered: true } : {}),
  });
}
