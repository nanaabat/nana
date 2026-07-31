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

export type CreatorInsightsSummary = {
  posts: number;
  likes: number;
  comments: number;
  saves: number;
  views: number;
  rows: CreatorInsightRow[];
};

export async function getCreatorInsightsForUser(userId: string): Promise<CreatorInsightsSummary> {
  const empty: CreatorInsightsSummary = {
    posts: 0,
    likes: 0,
    comments: 0,
    saves: 0,
    views: 0,
    rows: [],
  };
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return empty;

  const { data: moments, error } = await admin
    .from("esi_profile_moments")
    .select("id, caption, created_at, process_updated_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(40);

  if (error || !moments?.length) return empty;

  const ids = moments.map((m) => String(m.id));
  const [likesRes, commentsRes, savesRes, impressions] = await Promise.all([
    admin.from("esi_profile_likes").select("target_id").in("target_id", ids),
    admin.from("esi_moment_comments").select("moment_id").in("moment_id", ids),
    admin.from("esi_profile_saves").select("target_id").in("target_id", ids),
    summarizeImpressionsForMoments(ids),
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
  };
}
