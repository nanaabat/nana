import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import {
  checkLandingRateLimit,
  clientIpKey,
  isAllowedLandingEvent,
  sanitizeLandingProps,
  sanitizePath,
  sanitizeReferrerHost,
  sanitizeSection,
  sanitizeTheme,
  sanitizeUtm,
} from "@/lib/analytics/landing-security";
import { insertLandingAnalyticsEvents } from "@/lib/db/landing-analytics";
import {
  ANALYTICS_VISITOR_COOKIE,
  SITE_DATA_COOKIE,
  hostFromHeaders,
  siteDataAnalyticsAllowed,
} from "@/lib/cookies/site-data-choice";

const MAX_BATCH = 24;

type IncomingEvent = {
  event?: string;
  session_id?: string;
  section?: string;
  path?: string;
  props?: Record<string, unknown>;
  referrer?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  theme?: string;
  viewport_w?: number;
};

function newVisitorId(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 32);
}

export async function POST(request: Request) {
  const cookieStore = await cookies();
  if (
    !siteDataAnalyticsAllowed(
      hostFromHeaders(request.headers),
      cookieStore.get(SITE_DATA_COOKIE)?.value,
    )
  ) {
    return jsonOk(request, { ok: true, skipped: "site-data" });
  }

  const ipKey = clientIpKey(request);
  if (!checkLandingRateLimit(`landing:${ipKey}`, 120)) {
    return jsonError(request, 429, { code: "rate_limited", message: "Too many events" });
  }

  let body: { events?: IncomingEvent[] };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const batch = Array.isArray(body.events) ? body.events.slice(0, MAX_BATCH) : [];
  if (batch.length === 0) {
    return jsonError(request, 400, { code: "empty_batch", message: "No events provided" });
  }

  let visitorId = cookieStore.get(ANALYTICS_VISITOR_COOKIE)?.value?.trim();
  let setVisitorCookie = false;
  if (!visitorId || visitorId.length > 64) {
    visitorId = newVisitorId();
    setVisitorCookie = true;
  }

  const user = await getCurrentUser();
  const rows = [];

  for (const item of batch) {
    const event = item.event?.trim();
    if (!event || !isAllowedLandingEvent(event)) continue;

    const sessionId = item.session_id?.trim();
    if (!sessionId || sessionId.length > 64) continue;

    rows.push({
      visitor_id: visitorId,
      session_id: sessionId,
      user_id: user?.id ?? null,
      event,
      section: sanitizeSection(item.section),
      path: sanitizePath(item.path),
      props: sanitizeLandingProps(item.props ?? {}),
      referrer_host: sanitizeReferrerHost(item.referrer ?? null),
      utm_source: sanitizeUtm(item.utm_source),
      utm_medium: sanitizeUtm(item.utm_medium),
      utm_campaign: sanitizeUtm(item.utm_campaign, 128),
      theme: sanitizeTheme(item.theme),
      viewport_w: item.viewport_w,
    });
  }

  if (rows.length === 0) {
    return jsonError(request, 400, { code: "invalid_events", message: "No valid events" });
  }

  await insertLandingAnalyticsEvents(rows);

  const response = jsonOk(request, { ok: true, accepted: rows.length });
  if (setVisitorCookie) {
    response.cookies.set(ANALYTICS_VISITOR_COOKIE, visitorId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 365,
      path: "/",
    });
  }
  return response;
}

export async function GET() {
  return NextResponse.json({ ok: true });
}
