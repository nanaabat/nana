import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  clampViewportWidth,
  sanitizeLandingProps,
  sanitizePath,
  sanitizeReferrerHost,
  sanitizeSection,
  sanitizeTheme,
  sanitizeUtm,
} from "@/lib/analytics/landing-security";

export type LandingAnalyticsInsert = {
  visitor_id: string;
  session_id: string;
  user_id?: string | null;
  event: string;
  section?: string | null;
  path?: string | null;
  props?: Record<string, unknown>;
  referrer_host?: string | null;
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  theme?: string | null;
  viewport_w?: number | null;
};

function normalizeRow(input: LandingAnalyticsInsert) {
  return {
    visitor_id: input.visitor_id.slice(0, 64),
    session_id: input.session_id.slice(0, 64),
    user_id: input.user_id ?? null,
    event: input.event.slice(0, 128),
    section: sanitizeSection(input.section),
    path: sanitizePath(input.path),
    props: sanitizeLandingProps(input.props ?? {}),
    referrer_host: sanitizeReferrerHost(input.referrer_host ?? null),
    utm_source: sanitizeUtm(input.utm_source),
    utm_medium: sanitizeUtm(input.utm_medium),
    utm_campaign: sanitizeUtm(input.utm_campaign, 128),
    theme: sanitizeTheme(input.theme),
    viewport_w: clampViewportWidth(input.viewport_w),
  };
}

export async function insertLandingAnalyticsEvents(rows: LandingAnalyticsInsert[]): Promise<void> {
  if (rows.length === 0) return;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;

  const payload = rows.map(normalizeRow);
  const { error } = await admin.from("landing_analytics_events").insert(payload);
  if (error) {
    if (/landing_analytics_events|relation|does not exist/i.test(error.message)) return;
    throw new Error(error.message);
  }
}

export type LandingAnalyticsSummary = {
  range_days: number;
  unique_visitors: number;
  sessions: number;
  page_views: number;
  signed_in_visitors: number;
  avg_session_duration_sec: number | null;
  section_views: { section: string; count: number }[];
  scroll_depth: { depth: number; count: number }[];
  top_ctas: { label: string; count: number }[];
  top_nav: { label: string; count: number }[];
  chapter_enters: { chapter: string; count: number }[];
  themes: { theme: string; count: number }[];
  referrers: { host: string; count: number }[];
  daily_views: { day: string; count: number }[];
  recent_paths: { session_id: string; sections: string[]; started_at: string }[];
  security: {
    rls_enabled: true;
    no_client_reads: true;
    props_sanitized: true;
    events_allowlisted: true;
  };
};

function sinceIso(days: number): string {
  return new Date(Date.now() - days * 86400000).toISOString();
}

function topEntries(map: Map<string, number>, limit = 12): { label: string; count: number }[] {
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([label, count]) => ({ label, count }));
}

function topSectionEntries(map: Map<string, number>, limit = 20): { section: string; count: number }[] {
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([section, count]) => ({ section, count }));
}

export async function fetchLandingAnalyticsSummary(days = 7): Promise<LandingAnalyticsSummary | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const rangeDays = Math.min(90, Math.max(1, Math.floor(days)));
  const since = sinceIso(rangeDays);

  const { data: rows, error } = await admin
    .from("landing_analytics_events")
    .select(
      "visitor_id, session_id, user_id, event, section, props, referrer_host, theme, created_at"
    )
    .gte("created_at", since)
    .order("created_at", { ascending: true })
    .limit(25_000);

  if (error) {
    if (/landing_analytics_events|relation|does not exist/i.test(error.message)) return null;
    throw new Error(error.message);
  }

  const events = rows ?? [];
  const visitors = new Set<string>();
  const sessions = new Set<string>();
  const signedInVisitors = new Set<string>();
  let pageViews = 0;

  const sectionViews = new Map<string, number>();
  const scrollDepth = new Map<string, number>();
  const ctaClicks = new Map<string, number>();
  const navClicks = new Map<string, number>();
  const chapterEnters = new Map<string, number>();
  const themes = new Map<string, number>();
  const referrers = new Map<string, number>();
  const dailyViews = new Map<string, number>();

  const sessionSections = new Map<string, { sections: string[]; started_at: string }>();
  const sessionDurations = new Map<string, { start: number; end: number }>();

  for (const row of events) {
    const visitorId = String(row.visitor_id);
    const sessionId = String(row.session_id);
    const event = String(row.event);
    const createdAt = String(row.created_at);
    const createdMs = Date.parse(createdAt);

    visitors.add(visitorId);
    sessions.add(sessionId);
    if (row.user_id) signedInVisitors.add(visitorId);

    const day = createdAt.slice(0, 10);
    dailyViews.set(day, (dailyViews.get(day) ?? 0) + (event === "page.view" ? 1 : 0));

    const duration = sessionDurations.get(sessionId);
    if (!duration) {
      sessionDurations.set(sessionId, { start: createdMs, end: createdMs });
    } else {
      duration.end = Math.max(duration.end, createdMs);
    }

    if (event === "page.view") pageViews += 1;

    if (event === "section.view" && row.section) {
      const section = String(row.section);
      sectionViews.set(section, (sectionViews.get(section) ?? 0) + 1);

      const path = sessionSections.get(sessionId);
      if (!path) {
        sessionSections.set(sessionId, { sections: [section], started_at: createdAt });
      } else if (path.sections[path.sections.length - 1] !== section) {
        path.sections.push(section);
      }
    }

    const props = (row.props ?? {}) as Record<string, unknown>;

    if (event === "scroll.depth" && typeof props.depth === "number") {
      const depthKey = String(Math.round(props.depth));
      scrollDepth.set(depthKey, (scrollDepth.get(depthKey) ?? 0) + 1);
    }

    if (event === "cta.click" && typeof props.label === "string") {
      ctaClicks.set(props.label, (ctaClicks.get(props.label) ?? 0) + 1);
    }

    if (event === "nav.click" && typeof props.label === "string") {
      navClicks.set(props.label, (navClicks.get(props.label) ?? 0) + 1);
    }

    if (event === "chapter.enter") {
      const chapter =
        (typeof props.chapter === "string" && props.chapter) ||
        (row.section ? String(row.section) : "unknown");
      chapterEnters.set(chapter, (chapterEnters.get(chapter) ?? 0) + 1);
    }

    if (event === "theme.detected" && row.theme) {
      themes.set(String(row.theme), (themes.get(String(row.theme)) ?? 0) + 1);
    }

    if (row.referrer_host) {
      const host = String(row.referrer_host);
      referrers.set(host, (referrers.get(host) ?? 0) + 1);
    }
  }

  let durationTotal = 0;
  let durationCount = 0;
  for (const { start, end } of sessionDurations.values()) {
    if (end > start) {
      durationTotal += (end - start) / 1000;
      durationCount += 1;
    }
  }

  const recent_paths = [...sessionSections.entries()]
    .sort((a, b) => b[1].started_at.localeCompare(a[1].started_at))
    .slice(0, 24)
    .map(([session_id, value]) => ({
      session_id: session_id.slice(0, 8) + "…",
      sections: value.sections,
      started_at: value.started_at,
    }));

  const scroll_depth = [25, 50, 75, 100].map((depth) => ({
    depth,
    count: scrollDepth.get(String(depth)) ?? 0,
  }));

  return {
    range_days: rangeDays,
    unique_visitors: visitors.size,
    sessions: sessions.size,
    page_views: pageViews,
    signed_in_visitors: signedInVisitors.size,
    avg_session_duration_sec:
      durationCount > 0 ? Math.round(durationTotal / durationCount) : null,
    section_views: topSectionEntries(sectionViews),
    scroll_depth,
    top_ctas: topEntries(ctaClicks, 10),
    top_nav: topEntries(navClicks, 10),
    chapter_enters: topEntries(chapterEnters, 6).map(({ label, count }) => ({
      chapter: label,
      count,
    })),
    themes: topEntries(themes, 4).map(({ label, count }) => ({ theme: label, count })),
    referrers: topEntries(referrers, 8).map(({ label, count }) => ({ host: label, count })),
    daily_views: [...dailyViews.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([day, count]) => ({ day, count })),
    recent_paths,
    security: {
      rls_enabled: true,
      no_client_reads: true,
      props_sanitized: true,
      events_allowlisted: true,
    },
  };
}
