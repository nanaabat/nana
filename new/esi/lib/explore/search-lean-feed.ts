import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { ShapedExploreItem } from "@/lib/social/relationship-feed";

/**
 * Fast Search grid source: latest public moments with a cover.
 * Avoids listExploreFeedItems (per-author fan-out), which times out on Hobby.
 */
export async function listLeanSearchExploreItems(
  limit: number,
  offset = 0,
): Promise<{ items: ShapedExploreItem[]; hasMore: boolean }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { items: [], hasMore: false };

  const take = Math.min(24, Math.max(1, limit));
  const from = Math.max(0, offset);
  const to = from + take; // inclusive range uses take+1 for hasMore

  const { data: rows, error } = await admin
    .from("esi_profile_moments")
    .select("id, user_id, caption, media_url, media_kind, created_at, visibility, aspect")
    .eq("visibility", "public")
    .is("archived_at", null)
    .not("media_url", "is", null)
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) {
    if (/archived_at/i.test(error.message)) {
      const fallback = await admin
        .from("esi_profile_moments")
        .select("id, user_id, caption, media_url, media_kind, created_at, visibility, aspect")
        .eq("visibility", "public")
        .not("media_url", "is", null)
        .order("created_at", { ascending: false })
        .range(from, to);
      if (fallback.error) throw new Error(fallback.error.message);
      return shapeLeanRows(admin, fallback.data ?? [], take);
    }
    throw new Error(error.message);
  }

  return shapeLeanRows(admin, rows ?? [], take);
}

async function shapeLeanRows(
  admin: SupabaseClient,
  rows: Array<Record<string, unknown>>,
  take: number,
): Promise<{ items: ShapedExploreItem[]; hasMore: boolean }> {
  const hasMore = rows.length > take;
  const page = rows.slice(0, take);
  const userIds = [...new Set(page.map((r) => String(r.user_id ?? "")).filter(Boolean))];
  const authors = new Map<string, { handle: string; displayName: string; avatarUrl?: string }>();

  if (userIds.length > 0) {
    const { data: profiles } = await admin
      .from("esi_profiles")
      .select("user_id, handle, display_name, avatar_url")
      .in("user_id", userIds);
    for (const p of profiles ?? []) {
      authors.set(String(p.user_id), {
        handle: String(p.handle ?? "unknown"),
        displayName: String(p.display_name ?? p.handle ?? "unknown"),
        avatarUrl: p.avatar_url != null ? String(p.avatar_url) : undefined,
      });
    }
  }

  const items: ShapedExploreItem[] = page.map((r) => {
    const userId = String(r.user_id ?? "");
    const author = authors.get(userId) ?? {
      handle: "unknown",
      displayName: "unknown",
    };
    return {
      id: String(r.id),
      kind: "media",
      visibility: "public",
      caption: typeof r.caption === "string" ? r.caption : "",
      createdAt: String(r.created_at ?? new Date().toISOString()),
      userId,
      mediaUrl: typeof r.media_url === "string" ? r.media_url : undefined,
      mediaKind: r.media_kind === "video" ? "video" : "photo",
      aspect: typeof r.aspect === "string" ? r.aspect : undefined,
      author: { ...author, userId },
      viewerRelation: "none",
    };
  });

  return { items, hasMore };
}
