import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { summarizeImpressionsForMoments } from "@/lib/db/moment-impressions";
import { momentFeedAt } from "@/lib/db/profiles";

export type CreatorInsightRow = {
  momentId: string;
  caption: string;
  createdAt: string;
  likes: number;
  comments: number;
  saves: number;
  reposts: number;
  views: number;
  dwellMs: number;
};

export type CreatorInsightsDay = {
  /** YYYY-MM-DD (UTC) */
  day: string;
  views: number;
};

export type CreatorInsightsSummary = {
  posts: number;
  likes: number;
  comments: number;
  saves: number;
  views: number;
  rows: CreatorInsightRow[];
  /** Daily impressions over the last N days (owner graph). */
  series: CreatorInsightsDay[];
};

function emptySummary(): CreatorInsightsSummary {
  return {
    posts: 0,
    likes: 0,
    comments: 0,
    saves: 0,
    views: 0,
    rows: [],
    series: [],
  };
}

function dayKey(iso: string): string {
  return iso.slice(0, 10);
}

function buildEmptySeries(days: number): CreatorInsightsDay[] {
  const out: CreatorInsightsDay[] = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    out.push({ day: d.toISOString().slice(0, 10), views: 0 });
  }
  return out;
}

async function impressionsSeriesForMoments(
  momentIds: string[],
  days = 28,
): Promise<CreatorInsightsDay[]> {
  const series = buildEmptySeries(days);
  if (momentIds.length === 0) return series;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return series;

  const since = series[0]?.day ? `${series[0].day}T00:00:00.000Z` : null;
  if (!since) return series;

  const { data, error } = await admin
    .from("esi_moment_impressions")
    .select("moment_id, created_at")
    .in("moment_id", momentIds.slice(0, 200))
    .gte("created_at", since);

  if (error) {
    if (!/esi_moment_impressions|relation|does not exist/i.test(error.message)) {
      console.error("[insights series]", error.message);
    }
    return series;
  }

  const byDay = new Map(series.map((s) => [s.day, 0]));
  for (const row of data ?? []) {
    const key = dayKey(String(row.created_at ?? ""));
    if (!key || !byDay.has(key)) continue;
    byDay.set(key, (byDay.get(key) ?? 0) + 1);
  }
  return series.map((s) => ({ day: s.day, views: byDay.get(s.day) ?? 0 }));
}

export async function getCreatorInsightsForUser(userId: string): Promise<CreatorInsightsSummary> {
  const empty = emptySummary();
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return empty;

  const { data: moments, error } = await admin
    .from("esi_profile_moments")
    .select("id, caption, created_at, process_updated_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(40);

  if (error || !moments?.length) return { ...empty, series: buildEmptySeries(28) };

  const ids = moments.map((m) => String(m.id));
  const [likesRes, commentsRes, savesRes, impressions, series] = await Promise.all([
    admin.from("esi_profile_likes").select("target_id").in("target_id", ids),
    admin.from("esi_moment_comments").select("moment_id").in("moment_id", ids),
    admin.from("esi_profile_saves").select("target_id").in("target_id", ids),
    summarizeImpressionsForMoments(ids),
    impressionsSeriesForMoments(ids, 28),
  ]);

  const countByTarget = (rows: Array<{ target_id?: unknown; moment_id?: unknown }> | null) => {
    const map = new Map<string, number>();
    for (const r of rows ?? []) {
      const id = String(r.target_id ?? r.moment_id ?? "");
      if (!id) continue;
      map.set(id, (map.get(id) ?? 0) + 1);
    }
    return map;
  };

  const likesBy = countByTarget(likesRes.data as Array<{ target_id?: unknown }> | null);
  const commentsBy = countByTarget(commentsRes.data as Array<{ moment_id?: unknown }> | null);
  const savesBy = countByTarget(savesRes.data as Array<{ target_id?: unknown }> | null);

  const rows: CreatorInsightRow[] = moments.map((m) => {
    const id = String(m.id);
    const imp = impressions.get(id) ?? { views: 0, dwellMs: 0 };
    return {
      momentId: id,
      caption: String(m.caption ?? "").slice(0, 120),
      createdAt: momentFeedAt({
        createdAt: String(m.created_at),
        processUpdatedAt: m.process_updated_at != null ? String(m.process_updated_at) : undefined,
      }),
      likes: likesBy.get(id) ?? 0,
      comments: commentsBy.get(id) ?? 0,
      saves: savesBy.get(id) ?? 0,
      reposts: 0,
      views: imp.views,
      dwellMs: imp.dwellMs,
    };
  });

  return {
    posts: rows.length,
    likes: rows.reduce((a, r) => a + r.likes, 0),
    comments: rows.reduce((a, r) => a + r.comments, 0),
    saves: rows.reduce((a, r) => a + r.saves, 0),
    views: rows.reduce((a, r) => a + r.views, 0),
    rows,
    series,
  };
}
