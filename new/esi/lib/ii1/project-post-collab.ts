/**
 * Project vault collaborators → II.I whole-post co-authors.
 *
 * When a moment is created with a projectId and that vault has members,
 * every accepted project collaborator (plus the owner if the poster is not
 * the owner) becomes an accepted Instagram-style co-author on the new post.
 * Solo vaults (owner only) stay solo authorship.
 */

import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export type ProjectPostCollabMembers = {
  posterUserId: string;
  projectOwnerId: string | null | undefined;
  collaboratorUserIds: string[];
};

/** Co-author user ids for a project-linked post (excludes the poster). Deduped. */
export function resolveProjectCoAuthorUserIds(input: ProjectPostCollabMembers): string[] {
  const poster = String(input.posterUserId ?? "").trim();
  if (!poster) return [];

  const out = new Set<string>();
  for (const raw of input.collaboratorUserIds) {
    const id = String(raw ?? "").trim();
    if (id && id !== poster) out.add(id);
  }
  const owner = String(input.projectOwnerId ?? "").trim();
  if (owner && owner !== poster) out.add(owner);
  return [...out];
}

export function projectPostShouldBeCollab(input: ProjectPostCollabMembers): boolean {
  return resolveProjectCoAuthorUserIds(input).length > 0;
}

/**
 * Upsert accepted whole-post collab rows for every accepted vault member
 * (and owner when the poster is a collaborator). Best-effort; never throws
 * for missing tables so create still succeeds.
 */
export async function attachAcceptedProjectCollaboratorsToMoment(input: {
  momentId: string;
  projectId: string;
  posterUserId: string;
}): Promise<{ attachedUserIds: string[] }> {
  const empty = { attachedUserIds: [] as string[] };
  const momentId = String(input.momentId ?? "").trim();
  const projectId = String(input.projectId ?? "").trim();
  const posterUserId = String(input.posterUserId ?? "").trim();
  if (!momentId || !projectId || !posterUserId) return empty;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return empty;

  try {
    const { data: project, error: pErr } = await admin
      .from("projects")
      .select("id, owner_id")
      .eq("id", projectId)
      .maybeSingle();
    if (pErr) {
      if (!/does not exist|schema cache|PGRST/i.test(pErr.message)) {
        console.error("[project-post-collab] project lookup", pErr.message);
      }
      return empty;
    }
    if (!project) return empty;

    const { data: collabRows, error: cErr } = await admin
      .from("project_collaborators")
      .select("user_id")
      .eq("project_id", projectId);
    if (cErr) {
      if (!/project_collaborators|does not exist|schema cache|PGRST/i.test(cErr.message)) {
        console.error("[project-post-collab] collaborators", cErr.message);
      }
      return empty;
    }

    const collaboratorUserIds = (collabRows ?? [])
      .map((r) => String((r as { user_id?: string }).user_id ?? "").trim())
      .filter(Boolean);

    const coAuthorIds = resolveProjectCoAuthorUserIds({
      posterUserId,
      projectOwnerId: project.owner_id != null ? String(project.owner_id) : null,
      collaboratorUserIds,
    });
    if (coAuthorIds.length === 0) return empty;

    const { data: existing, error: eErr } = await admin
      .from("esi_moment_collab_invites")
      .select("id, invitee_user_id, status, invite_mode")
      .eq("source_moment_id", momentId)
      .in("invitee_user_id", coAuthorIds)
      .in("invite_mode", ["collaborator", "lane"]);
    if (eErr) {
      if (!/esi_moment_collab_invites|does not exist|schema cache|PGRST/i.test(eErr.message)) {
        console.error("[project-post-collab] existing invites", eErr.message);
      }
      return empty;
    }

    const byInvitee = new Map<string, { id: string; status: string; inviteMode: string }>();
    for (const row of existing ?? []) {
      const invitee = String(row.invitee_user_id);
      if (!byInvitee.has(invitee)) {
        byInvitee.set(invitee, {
          id: String(row.id),
          status: String(row.status),
          inviteMode: String(row.invite_mode ?? "collaborator"),
        });
      }
    }

    const attachedUserIds: string[] = [];
    const now = new Date().toISOString();

    for (const inviteeUserId of coAuthorIds) {
      const prior = byInvitee.get(inviteeUserId);
      if (prior?.status === "accepted") {
        attachedUserIds.push(inviteeUserId);
        continue;
      }
      if (prior?.status === "pending" && prior.inviteMode === "collaborator") {
        const { error: upErr } = await admin
          .from("esi_moment_collab_invites")
          .update({
            status: "accepted",
            accepted_moment_id: momentId,
            updated_at: now,
          })
          .eq("id", prior.id);
        if (upErr) {
          console.error("[project-post-collab] accept pending", upErr.message);
          continue;
        }
        attachedUserIds.push(inviteeUserId);
        continue;
      }
      if (prior) {
        // Lane / declined / revoked: leave alone; do not force whole-post collab over lane seats.
        continue;
      }

      const { error: insErr } = await admin.from("esi_moment_collab_invites").insert({
        source_moment_id: momentId,
        inviter_user_id: posterUserId,
        invitee_user_id: inviteeUserId,
        status: "accepted",
        accepted_moment_id: momentId,
        invite_mode: "collaborator",
        note: "Project collaborator",
        updated_at: now,
      });
      if (insErr) {
        if (!/esi_moment_collab_invites|does not exist|schema cache|PGRST|duplicate|unique/i.test(
          insErr.message,
        )) {
          console.error("[project-post-collab] insert", insErr.message);
        }
        continue;
      }
      attachedUserIds.push(inviteeUserId);
    }

    return { attachedUserIds };
  } catch (err) {
    console.error(
      "[project-post-collab] attach failed",
      err instanceof Error ? err.message : err,
    );
    return empty;
  }
}
