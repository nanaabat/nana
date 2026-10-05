import { jsonError, jsonOk } from "@/lib/api/http-error";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { searchExploreProfiles } from "@/lib/db/profiles";
import { isImplementationProbeQuery } from "@/lib/security/ai-crawlers";

/** Public profile typeahead for II.I Search (people + work). */
export async function GET(request: Request) {
  if (
    !assertPublicIntakeRateLimit({
      request,
      kind: "explore-users-search",
      ipMaxPerMinute: 90,
    })
  ) {
    return jsonError(request, 429, {
      code: "rate_limited",
      message: "Too many requests",
    });
  }

  const url = new URL(request.url);
  const q = String(url.searchParams.get("q") || "").trim();
  if (q.length < 1 || isImplementationProbeQuery(q)) {
    return jsonOk(request, { ok: true, users: [] });
  }

  try {
    const users = await searchExploreProfiles(q, 12);
    return jsonOk(request, {
      ok: true,
      users: users.map((u) => ({
        userId: u.user_id,
        handle: u.handle,
        displayName: u.display_name,
        avatarUrl: u.avatar_url,
        tagline: u.tagline,
      })),
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Search failed";
    return jsonError(request, 500, { code: "search_failed", message });
  }
}
