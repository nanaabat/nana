import { jsonError } from "@/lib/api/http-error";

type RouteContext = { params: Promise<{ handle: string; kind: string }> };

/**
 * Friends / haters / lovers member lists are intentionally unavailable.
 * Followers (public, no kind) live at /api/social/[handle]/followers.
 * Only counts are public for H/L/F (see /api/social/[handle]/counts).
 */
export async function GET(request: Request, context: RouteContext) {
  const { kind } = await context.params;
  const normalized = kind?.toLowerCase?.() ?? "";
  if (normalized === "followers") {
    return jsonError(request, 403, {
      code: "use_followers_route",
      message:
        "Use /api/social/{handle}/followers for the public followers list (no relationship kinds).",
    });
  }
  return jsonError(request, 403, {
    code: "members_private",
    message: "Friends, haters, and lovers show counts only — member names are private.",
  });
}
