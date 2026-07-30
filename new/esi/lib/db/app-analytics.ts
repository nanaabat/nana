import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  clampViewportWidth,
  sanitizePath,
  sanitizeReferrerHost,
  sanitizeTheme,
} from "@/lib/analytics/landing-security";
import type { AppSurface } from "@/lib/analytics/app-surfaces";

export type AppPageViewInsert = {
  visitor_id?: string | null;
  session_id: string;
  user_id?: string | null;
  path: string;
  surface: AppSurface | string;
  feature?: string | null;
  referrer_host?: string | null;
  theme?: string | null;
  viewport_w?: number | null;
};

function normalizeRow(input: AppPageViewInsert) {
  return {
    visitor_id: input.visitor_id?.slice(0, 64) ?? null,
    session_id: input.session_id.slice(0, 64),
    user_id: input.user_id ?? null,
    path: sanitizePath(input.path),
    surface: String(input.surface).slice(0, 64),
    feature: input.feature ? String(input.feature).slice(0, 64) : null,
    referrer_host: sanitizeReferrerHost(input.referrer_host ?? null),
    theme: sanitizeTheme(input.theme),
    viewport_w: clampViewportWidth(input.viewport_w),
  };
}

export async function insertAppPageView(row: AppPageViewInsert): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;

  const { error } = await admin.from("app_page_views").insert(normalizeRow(row));
  if (error) {
    if (/app_page_views|relation|does not exist/i.test(error.message)) return;
    throw new Error(error.message);
  }
}

export type AppAnalyticsSummary = {
  range_days: number;
  total_views: number;
  unique_sessions: number;
  signed_in_views: number;
  by_surface: { surface: string; count: number }[];
  by_feature: { feature: string; count: number }[];
  by_path: { path: string; count: number }[];
  daily_views: { day: string; count: number }[];
};

function sinceIso(days: number): string {
  return new Date(Date.now() - days * 86400000).toISOString();
}

export async function fetchAppAnalyticsSummary(days = 7): Promise<AppAnalyticsSummary | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const rangeDays = Math.min(90, Math.max(1, Math.floor(days)));
  const since = sinceIso(rangeDays);

  const { data: rows, error } = await admin
    .from("app_page_views")
    .select("session_id, user_id, path, surface, feature, created_at")
    .gte("created_at", since)
    .order("created_at", { ascending: true })
    .limit(25_000);

  if (error) {
    if (/app_page_views|relation|does not exist/i.test(error.message)) return null;
    throw new Error(error.message);
  }

  const events = rows ?? [];
  const sessions = new Set<string>();
  let signedInViews = 0;
  const bySurface = new Map<string, number>();
  const byFeature = new Map<string, number>();
  const byPath = new Map<string, number>();
  const dailyViews = new Map<string, number>();

  for (const row of events) {
    sessions.add(String(row.session_id));
    if (row.user_id) signedInViews += 1;

    const surface = String(row.surface);
    bySurface.set(surface, (bySurface.get(surface) ?? 0) + 1);

    if (row.feature) {
      const key = `${surface}:${row.feature}`;
      byFeature.set(key, (byFeature.get(key) ?? 0) + 1);
    }

    const path = String(row.path);
    byPath.set(path, (byPath.get(path) ?? 0) + 1);

    const day = String(row.created_at).slice(0, 10);
    dailyViews.set(day, (dailyViews.get(day) ?? 0) + 1);
  }

  const top = (map: Map<string, number>, limit = 16) =>
    [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([key, count]) => ({ key, count }));

  return {
    range_days: rangeDays,
    total_views: events.length,
    unique_sessions: sessions.size,
    signed_in_views: signedInViews,
    by_surface: top(bySurface).map(({ key, count }) => ({ surface: key, count })),
    by_feature: top(byFeature).map(({ key, count }) => ({ feature: key, count })),
    by_path: top(byPath, 12).map(({ key, count }) => ({ path: key, count })),
    daily_views: [...dailyViews.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([day, count]) => ({ day, count })),
  };
}
