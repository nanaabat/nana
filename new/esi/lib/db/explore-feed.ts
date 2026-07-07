import { buildPublicPortfolioFeed } from "@/lib/portfolio/build-public-feed";
import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";
import {
  listPublicMomentsForUser,
  listPublicProjectsForUser,
} from "@/lib/db/profiles";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

function isMissingTable(message: string): boolean {
  return /esi_profiles|relation|does not exist/i.test(message);
}

/** Cross-designer public feed — moments, media, and vault chronicles merged by recency. */
export async function listExploreFeedItems(limit = 64): Promise<ExploreFeedItem[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  try {
    const { data: profiles, error } = await admin
      .from("esi_profiles")
      .select("user_id, handle, display_name, avatar_url")
      .eq("onboarding_complete", true)
      .order("updated_at", { ascending: false })
      .limit(24);

    if (error) {
      if (isMissingTable(error.message)) return [];
      console.error("[listExploreFeedItems]", error.message);
      return [];
    }

    const items: ExploreFeedItem[] = [];

    await Promise.all(
      (profiles ?? []).map(async (row) => {
        const userId = String(row.user_id);
        const author = {
          handle: String(row.handle),
          displayName: String(row.display_name),
          avatarUrl: row.avatar_url != null ? String(row.avatar_url) : undefined,
        };

        const [moments, projects] = await Promise.all([
          listPublicMomentsForUser(userId),
          listPublicProjectsForUser(userId),
        ]);

        const feed = buildPublicPortfolioFeed(moments, projects);
        for (const moment of feed) {
          items.push({ ...moment, author });
        }
      }),
    );

    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
  } catch (err) {
    console.error("[listExploreFeedItems]", err instanceof Error ? err.message : err);
    return [];
  }
}
