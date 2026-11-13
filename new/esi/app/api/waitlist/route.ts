import { after } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { countWaitlistReferrals, insertWaitlistSignup } from "@/lib/db/waitlist";
import { sendWaitlistNotify } from "@/lib/email/send-waitlist-notify";
import { isResendConfigured } from "@/lib/email/resend";
import { normalizeWaitlistTierId } from "@/lib/pricing/waitlist-content";
import { normalizeWaitlistRef, waitlistSharePathForTier } from "@/lib/waitlist/referral";
import { waitlistDisplayPosition } from "@/lib/waitlist/display-position";
import { isMarketingWaitlistTierId } from "@/lib/waitlist/marketing-tiers";
import { ESI_MAIN_WEB_URL, marketingApexRedirectUrl } from "@/lib/config/public-hosts";

export const maxDuration = 60;

function isValidEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function shareUrl(request: Request, tier: string, code: string): string {
  const path = waitlistSharePathForTier(tier, code);
  const forwarded = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwarded || request.headers.get("host")?.trim();
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  const origin = host ? `${proto}://${host}` : new URL(request.url).origin;
  const redirected = marketingApexRedirectUrl(new URL(`${origin}${path}`));
  if (redirected) return `${ESI_MAIN_WEB_URL}${path}`;
  return `${origin}${path}`;
}

function bookingYears(value: unknown): 1 | 2 | 3 | null {
  const years = Number(value);
  return years === 1 || years === 2 || years === 3 ? years : null;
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

  const social = typeof record.social === "string" ? record.social.trim().slice(0, 40) : "";
  const years = bookingYears(record.years);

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
    const notice = { email, tier, ...(social ? { social } : {}), ...(years ? { years } : {}) };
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

  const referral_count = await countWaitlistReferrals(result.join.referralCode);
  const display_number = waitlistDisplayPosition({
    ordinal: result.join.ordinal,
    email,
    tier,
    referralCount: referral_count,
  });

  return jsonOk(request, {
    ok: true,
    display_number,
    position: display_number,
    referral_code: result.join.referralCode,
    referral_count,
    share_url: shareUrl(request, tier, result.join.referralCode),
    ...(result.join.alreadyRegistered ? { already_registered: true } : {}),
    ...(years ? { years } : {}),
    ...(social ? { social } : {}),
  });
}
