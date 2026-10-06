import { jsonError, jsonOk } from "@/lib/api/http-error";
import { adminHasCapability } from "@/lib/auth/require-capability";
import { getCurrentUser } from "@/lib/auth/session";
import { isBetaEngineerUser } from "@/lib/beta/membership";
import { getOrCreateDmThreadByHandle } from "@/lib/db/esi-dms";
import { createGroupChain } from "@/lib/db/group-chains";
import { listIi1ChainReadCursors } from "@/lib/db/ii1-chain-read";
import { userCanOpenDoudsLounge } from "@/lib/db/douds-lounge";
import { createStudioSubline, userHasCustomerTeamLine } from "@/lib/db/customer-team-lines";
import { listLineChainsForUser } from "@/lib/db/line-chains";
import { ChatMessageValidationError } from "@/lib/chat/message-security";
import { isChainInboxFolder } from "@/lib/projects/line-inbox";
import { notifyGroupChainInvitees } from "@/lib/social/chain-notify";
import { after } from "next/server";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in to view messages" });
  }
  try {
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

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in to message" });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const kind = typeof body.kind === "string" ? body.kind.trim().toLowerCase() : "";
  if (kind === "studio") {
    const name = typeof body.name === "string" ? body.name : "";
    try {
      const created = await createStudioSubline({
        userId: user.id,
        email: String(user.email || ""),
        name,
      });
      return jsonOk(request, { threadId: created.threadId, lineId: created.lineId, kind: "studio" }, { status: 201 });
    } catch (e) {
      const message = e instanceof Error ? e.message : "Could not open a subline";
      if (/owner|name|exists|team first|characters/i.test(message)) {
        return jsonError(request, 400, { code: "invalid_subline", message });
      }
      return jsonError(request, 503, { code: "subline_failed", message });
    }
  }
  if (kind === "group") {
    const name = typeof body.name === "string" ? body.name : "";
    const handles = Array.isArray(body.handles)
      ? body.handles.filter((h): h is string => typeof h === "string")
      : [];
    try {
      const created = await createGroupChain({
        creatorUserId: user.id,
        name,
        memberHandles: handles,
      });
      after(() => {
        void notifyGroupChainInvitees({
          threadId: created.threadId,
          actorId: user.id,
          invitedUserIds: created.invitedUserIds,
        });
      });
      return jsonOk(
        request,
        { threadId: created.threadId, chainId: created.chainId, kind: "group" },
        { status: 201 },
      );
    } catch (e) {
      const message = e instanceof Error ? e.message : "Could not create group chain";
      if (/required|at least one|name/i.test(message)) {
        return jsonError(request, 400, { code: "invalid_group", message });
      }
      return jsonError(request, 503, { code: "group_failed", message });
    }
  }

  const handle =
    typeof body.handle === "string"
      ? body.handle.replace(/^@/, "").trim()
      : typeof body.peerHandle === "string"
        ? body.peerHandle.replace(/^@/, "").trim()
        : "";

  if (!handle) {
    return jsonError(request, 400, {
      code: "handle_required",
      message: "handle required",
    });
  }

  try {
    const { threadId, peerUserId } = await getOrCreateDmThreadByHandle(user.id, handle);
    return jsonOk(request, { threadId, peerUserId, handle }, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not start conversation";
    if (e instanceof ChatMessageValidationError) {
      return jsonError(request, 400, { code: "invalid_message", message });
    }
    if (/not found/i.test(message)) {
      return jsonError(request, 404, { code: "not_found", message });
    }
    if (/yourself/i.test(message)) {
      return jsonError(request, 400, { code: "self_message", message });
    }
    return jsonError(request, 503, { code: "dm_failed", message });
  }
}
