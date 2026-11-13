import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import {
  checkLandingRateLimit,
  clientIpKey,
  sanitizePath,
  sanitizeReferrerHost,
  sanitizeTheme,
} from "@/lib/analytics/landing-security";
import { surfaceForPath } from "@/lib/analytics/app-surfaces";
import { insertAppPageView } from "@/lib/db/app-analytics";
import {
  ANALYTICS_VISITOR_COOKIE,
  SITE_DATA_COOKIE,
  hostFromHeaders,
  siteDataAnalyticsAllowed,
} from "@/lib/cookies/site-data-choice";

type IncomingBody = {
  session_id?: string;
  path?: string;
  referrer?: string;
  theme?: string;
  viewport_w?: number;
};

function detectThemeFromBody(theme: string | undefined): string | null {
  return sanitizeTheme(theme);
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
  if (!checkLandingRateLimit(`app-page:${ipKey}`, 90)) {
    return jsonError(request, 429, { code: "rate_limited", message: "Too many events" });
  }

  let body: IncomingBody;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const sessionId = body.session_id?.trim();
  if (!sessionId || sessionId.length > 64) {
    return jsonError(request, 400, { code: "invalid_session", message: "Invalid session_id" });
  }

  const path = sanitizePath(body.path);
  const { surface, feature } = surfaceForPath(path);

  // Landing page has dedicated analytics skip duplicate page views.
  if (surface === "landing") {
    return jsonOk(request, { ok: true, skipped: "landing" });
  }

  const visitorId = cookieStore.get(ANALYTICS_VISITOR_COOKIE)?.value?.trim()?.slice(0, 64) ?? null;
  const user = await getCurrentUser();

  await insertAppPageView({
    visitor_id: visitorId,
    session_id: sessionId,
    user_id: user?.id ?? null,
    path,
    surface,
    feature: feature ?? null,
    referrer_host: sanitizeReferrerHost(body.referrer ?? null),
    theme: detectThemeFromBody(body.theme),
    viewport_w: body.viewport_w,
  });

  return jsonOk(request, { ok: true, surface, feature: feature ?? null });
}

export async function GET() {
  return jsonOk(new Request("http://local"), { ok: true });
}
