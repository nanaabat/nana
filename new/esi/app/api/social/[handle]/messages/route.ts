import { jsonError, jsonOk } from "@/lib/api/http-error";
import { adminHasCapability } from "@/lib/auth/require-capability";
import { getCurrentUser } from "@/lib/auth/session";
import { isBetaEngineerUser } from "@/lib/beta/membership";
import { listIi1ChainReadCursors } from "@/lib/db/ii1-chain-read";
import { userCanOpenDoudsLounge } from "@/lib/db/douds-lounge";
import { userHasCustomerTeamLine } from "@/lib/db/customer-team-lines";
import { listLineChainsForUser } from "@/lib/db/line-chains";
import { getProfileByHandle } from "@/lib/db/profiles";
import { isChainInboxFolder } from "@/lib/projects/line-inbox";

type RouteContext = { params: Promise<{ handle: string }> };

/**
 * Messages inbox tab is owner-only.
 * Non-owners must not read another user's thread list via this profile-scoped route.
 * Starting a DM with someone uses POST /api/messages { handle } instead.
 */
export async function GET(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, {
      code: "unauthorized",
      message: "Sign in to view your messages",
    });
  }

  const { handle } = await context.params;
  if (!handle?.trim()) {
    return jsonError(request, 400, { code: "handle_required", message: "Handle required" });
  }

  try {
    const row = await getProfileByHandle(handle);
    if (!row) {
      return jsonError(request, 404, { code: "not_found", message: "Profile not found" });
    }

    if (row.user_id !== user.id) {
      return jsonError(request, 403, {
        code: "messages_private",
        message: "Messages are private to the profile owner",
      });
    }

    const url = new URL(request.url);
    const folderRaw = (url.searchParams.get("folder") ?? "").trim();
    const folder = isChainInboxFolder(folderRaw) ? folderRaw : null;
    const [threads, loungeAccess, adminTeam, studioLine, doudsAccess, readCursors] = await Promise.all([
      listLineChainsForUser(user.id, { folder }),
      isBetaEngineerUser(user.id, user.email),
      user.email
        ? adminHasCapability(user.email, "admin_console").catch(() => false)
        : Promise.resolve(false),
      userHasCustomerTeamLine(user.id),
      userCanOpenDoudsLounge(user.id, user.email),
      listIi1ChainReadCursors(user.id),
    ]);
    const teamAccess = adminTeam || studioLine;
    return jsonOk(request, {
      handle: row.handle,
      threads,
      folder: folder ?? "all",
      loungeAccess,
      teamAccess,
      doudsAccess,
      readCursors,
    });
  } catch (e) {
    return jsonError(request, 503, {
      code: "messages_failed",
      message: e instanceof Error ? e.message : "Could not load messages",
    });
  }
}
