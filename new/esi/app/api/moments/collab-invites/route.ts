import { after } from "next/server";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import {
  createMomentCollabInvite,
  leaveMomentCollab,
  listMomentCollabRoster,
  listPendingCollabInvitesForUser,
  removeMomentCollaborator,
  respondMomentCollabInvite,
  revokeMomentCollabInvite,
} from "@/lib/db/moment-collab-invites";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { shouldNavigateAfterCollabAccept } from "@/lib/ii1/collab-invite-copy";
import { notifyEngagementRecipient } from "@/lib/social/engagement-notify";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }
  try {
    const url = new URL(request.url);
    const momentId = (url.searchParams.get("momentId") ?? "").trim();
    if (momentId) {
      const roster = await listMomentCollabRoster({
        momentId,
        ownerUserId: user.id,
      });
      return jsonOk(request, roster);
    }
    const invites = await listPendingCollabInvitesForUser(user.id);
    return jsonOk(request, { invites });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not load invites";
    const status = /Only the post owner|Forbidden|not found/i.test(message) ? 403 : 503;
    return jsonError(request, status, {
      code: "collab_list_failed",
      message,
    });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      action?: string;
      momentId?: string;
      inviteeHandle?: string;
      inviteId?: string;
      note?: string;
      inviteMode?: string;
      assignedTypeIndex?: number;
      collaboratorUserId?: string;
    };
    const action = String(body.action ?? "create").trim();

    if (action === "accept" || action === "decline") {
      const inviteId = String(body.inviteId ?? "").trim();
      if (!inviteId) {
        return jsonError(request, 400, { code: "invite_required", message: "Invite id required" });
      }

      const admin = createSupabaseServiceRoleClient();
      const { data: inviteRow } = admin
        ? await admin
            .from("esi_moment_collab_invites")
            .select("inviter_user_id, source_moment_id, invite_mode")
            .eq("id", inviteId)
            .maybeSingle()
        : { data: null };

      const invite = await respondMomentCollabInvite({
        inviteId,
        inviteeUserId: user.id,
        accept: action === "accept",
      });
      const payload: { invite: typeof invite; remakeMomentId?: string } = { invite };
      if (
        action === "accept" &&
        invite.acceptedMomentId &&
        shouldNavigateAfterCollabAccept(invite.inviteMode ?? inviteRow?.invite_mode)
      ) {
        payload.remakeMomentId = invite.acceptedMomentId;
        if (inviteRow?.inviter_user_id) {
          after(async () => {
            await notifyEngagementRecipient({
              recipientId: String(inviteRow.inviter_user_id),
              actorId: user.id,
              kind: "collab_accept",
              targetId: String(inviteRow.source_moment_id),
            });
          });
        }
      } else if (action === "accept" && inviteRow?.inviter_user_id) {
        after(async () => {
          await notifyEngagementRecipient({
            recipientId: String(inviteRow.inviter_user_id),
            actorId: user.id,
            kind: "collab_accept",
            targetId: String(inviteRow.source_moment_id),
          });
        });
      }
      return jsonOk(request, payload);
    }

    if (action === "revoke") {
      const inviteId = String(body.inviteId ?? "").trim();
      if (!inviteId) {
        return jsonError(request, 400, { code: "invite_required", message: "Invite id required" });
      }
      const invite = await revokeMomentCollabInvite({
        inviteId,
        ownerUserId: user.id,
      });
      return jsonOk(request, { invite });
    }

    if (action === "remove") {
      const momentId = String(body.momentId ?? "").trim();
      const collaboratorUserId = String(body.collaboratorUserId ?? "").trim();
      if (!momentId || !collaboratorUserId) {
        return jsonError(request, 400, {
          code: "fields_required",
          message: "momentId and collaboratorUserId are required",
        });
      }
      await removeMomentCollaborator({
        momentId,
        ownerUserId: user.id,
        collaboratorUserId,
      });
      return jsonOk(request, { ok: true });
    }

    if (action === "leave") {
      const momentId = String(body.momentId ?? "").trim();
      if (!momentId) {
        return jsonError(request, 400, {
          code: "fields_required",
          message: "momentId is required",
        });
      }
      await leaveMomentCollab({
        momentId,
        collaboratorUserId: user.id,
      });
      return jsonOk(request, { ok: true });
    }

    const momentId = String(body.momentId ?? "").trim();
    const handle = String(body.inviteeHandle ?? "")
      .trim()
      .replace(/^@/, "")
      .toLowerCase();
    const inviteMode =
      body.inviteMode === "lane"
        ? "lane"
        : body.inviteMode === "collaborator"
          ? "collaborator"
          : "remake";
    const assignedTypeIndex =
      body.assignedTypeIndex != null ? Number(body.assignedTypeIndex) : undefined;

    if (!momentId || !handle) {
      return jsonError(request, 400, {
        code: "fields_required",
        message: "momentId and inviteeHandle are required",
      });
    }

    const admin = createSupabaseServiceRoleClient();
    if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
    const { data: profile, error } = await admin
      .from("esi_profiles")
      .select("user_id, handle")
      .eq("handle", handle)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!profile?.user_id) {
      return jsonError(request, 404, { code: "user_not_found", message: "Handle not found" });
    }

    const invite = await createMomentCollabInvite({
      sourceMomentId: momentId,
      inviterUserId: user.id,
      inviteeUserId: String(profile.user_id),
      note: body.note,
      inviteMode,
      assignedTypeIndex,
    });

    after(async () => {
      await notifyEngagementRecipient({
        recipientId: String(profile.user_id),
        actorId: user.id,
        kind: "collab_invite",
        targetId: momentId,
      });
    });

    return jsonOk(request, { invite }, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not create invite";
    const status = /Forbidden|Only the post|Cannot invite|Lane collab|reserved|not found|no longer pending|already has|Owners cannot|not a collaborator/i.test(
      message,
    )
      ? 403
      : 503;
    return jsonError(request, status, { code: "collab_invite_failed", message });
  }
}
