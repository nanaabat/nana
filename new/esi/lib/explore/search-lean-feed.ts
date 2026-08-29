import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { isSearchGridCoverUrl } from "@/lib/media/moment-media-ref";
import type { ShapedExploreItem } from "@/lib/social/relationship-feed";

export type LeanSearchPage = {
  items: ShapedExploreItem[];
  hasMore: boolean;
  nextOffset: number | null;
};

/**
 * Fast Search grid source: latest public moments with a cover.
 * Avoids listExploreFeedItems (per-author fan-out), which times out on Hobby.
 * Skips inline data: covers so the JSON stays small on mobile Safari.
 */
export async function listLeanSearchExploreItems(
  limit: number,
  offset = 0,
): Promise<LeanSearchPage> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { items: [], hasMore: false, nextOffset: null };

  const take = Math.min(24, Math.max(1, limit));
  const from = Math.max(0, offset);
  const windowSize = Math.min(48, Math.max(take * 3, take + 1));
  const to = from + windowSize; // inclusive range; extra rows replace data: covers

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
      return shapeLeanRows(admin, fallback.data ?? [], take, from, windowSize);
    }
    throw new Error(error.message);
  }

  return shapeLeanRows(admin, rows ?? [], take, from, windowSize);
}

export function selectLeanSearchCoverRows(
  rows: Array<Record<string, unknown>>,
  take: number,
  from: number,
  windowSize: number,
): { page: Array<Record<string, unknown>>; hasMore: boolean; nextOffset: number | null } {
  const page: Array<Record<string, unknown>> = [];
  let consumed = 0;
  for (const row of rows) {
    consumed += 1;
    const url = typeof row.media_url === "string" ? row.media_url : undefined;
    if (!isSearchGridCoverUrl(url)) continue;
    page.push(row);
    if (page.length >= take) break;
  }
  const moreInWindow = consumed < rows.length;
  const filledWindow = rows.length >= windowSize + 1;
  const hasMore = moreInWindow || filledWindow;
  return {
    page,
    hasMore,
    nextOffset: hasMore ? from + consumed : null,
  };
}

async function shapeLeanRows(
  admin: SupabaseClient,
  rows: Array<Record<string, unknown>>,
  take: number,
  from: number,
  windowSize: number,
): Promise<LeanSearchPage> {
  const { page, hasMore, nextOffset } = selectLeanSearchCoverRows(rows, take, from, windowSize);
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

  return { items, hasMore, nextOffset };
}
