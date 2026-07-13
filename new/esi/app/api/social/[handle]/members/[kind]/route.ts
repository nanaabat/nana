import { jsonError } from "@/lib/api/http-error";

type RouteContext = { params: Promise<{ handle: string }> };

/**
 * Friends / haters / lovers member lists are intentionally unavailable.
 * Only counts are public (see /api/social/[handle]/counts).
 */
export async function GET(request: Request, _context: RouteContext) {
  return jsonError(request, 403, {
    code: "members_private",
    message: "Friends, haters, and lovers show counts only — member names are private.",
  });
}
