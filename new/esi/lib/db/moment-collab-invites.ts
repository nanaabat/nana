import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export type MomentCollabInvite = {
  id: string;
  sourceMomentId: string;
  inviterUserId: string;
  inviteeUserId: string;
  status: "pending" | "accepted" | "declined" | "revoked";
  acceptedMomentId?: string;
  note?: string;
  createdAt: string;
  inviterHandle?: string;
  inviteeHandle?: string;
  sourceCaption?: string;
};

function missing(message: string): boolean {
  return /esi_moment_collab_invites|relation|does not exist/i.test(message);
}

function mapRow(raw: Record<string, unknown>): MomentCollabInvite {
  return {
    id: String(raw.id),
    sourceMomentId: String(raw.source_moment_id),
    inviterUserId: String(raw.inviter_user_id),
    inviteeUserId: String(raw.invitee_user_id),
    status: raw.status as MomentCollabInvite["status"],
    acceptedMomentId: raw.accepted_moment_id != null ? String(raw.accepted_moment_id) : undefined,
    note: raw.note != null ? String(raw.note) : undefined,
    createdAt: String(raw.created_at),
  };
}

export async function createMomentCollabInvite(input: {
  sourceMomentId: string;
  inviterUserId: string;
  inviteeUserId: string;
  note?: string;
}): Promise<MomentCollabInvite> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { data: moment, error: mErr } = await admin
    .from("esi_profile_moments")
    .select("id, user_id")
    .eq("id", input.sourceMomentId)
    .maybeSingle();
  if (mErr) throw new Error(mErr.message);
  if (!moment) throw new Error("Moment not found");
  if (String(moment.user_id) !== input.inviterUserId) {
    throw new Error("Only the post owner can invite a remake collaborator");
  }
  if (input.inviteeUserId === input.inviterUserId) {
    throw new Error("Cannot invite yourself");
  }

  const { data, error } = await admin
    .from("esi_moment_collab_invites")
    .insert({
      source_moment_id: input.sourceMomentId,
      inviter_user_id: input.inviterUserId,
      invitee_user_id: input.inviteeUserId,
      note: input.note?.trim().slice(0, 280) || null,
      status: "pending",
      updated_at: new Date().toISOString(),
    })
    .select("*")
    .single();

  if (error) {
    if (missing(error.message)) throw new Error("Collab invites not available yet");
    throw new Error(error.message);
  }
  return mapRow(data as Record<string, unknown>);
}

export async function listPendingCollabInvitesForUser(
  userId: string,
): Promise<MomentCollabInvite[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data, error } = await admin
    .from("esi_moment_collab_invites")
    .select("*")
    .eq("invitee_user_id", userId)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(40);

  if (error) {
    if (!missing(error.message)) console.error("[collab invites]", error.message);
    return [];
  }

  const invites = (data ?? []).map((r) => mapRow(r as Record<string, unknown>));
  const userIds = [...new Set(invites.flatMap((i) => [i.inviterUserId, i.inviteeUserId]))];
  const momentIds = [...new Set(invites.map((i) => i.sourceMomentId))];

  if (userIds.length > 0) {
    const { data: profiles } = await admin
      .from("esi_profiles")
      .select("user_id, handle")
      .in("user_id", userIds);
    const byId = new Map((profiles ?? []).map((p) => [String(p.user_id), String(p.handle)]));
    for (const inv of invites) {
      inv.inviterHandle = byId.get(inv.inviterUserId);
      inv.inviteeHandle = byId.get(inv.inviteeUserId);
    }
  }

  if (momentIds.length > 0) {
    const { data: moments } = await admin
      .from("esi_profile_moments")
      .select("id, caption")
      .in("id", momentIds);
    const byId = new Map((moments ?? []).map((m) => [String(m.id), String(m.caption ?? "")]));
    for (const inv of invites) {
      inv.sourceCaption = byId.get(inv.sourceMomentId);
    }
  }

  return invites;
}

export async function respondMomentCollabInvite(input: {
  inviteId: string;
  inviteeUserId: string;
  accept: boolean;
}): Promise<MomentCollabInvite> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { data: row, error } = await admin
    .from("esi_moment_collab_invites")
    .select("*")
    .eq("id", input.inviteId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!row) throw new Error("Invite not found");
  if (String(row.invitee_user_id) !== input.inviteeUserId) throw new Error("Forbidden");
  if (String(row.status) !== "pending") throw new Error("Invite is no longer pending");

  const status = input.accept ? "accepted" : "declined";
  const { data: updated, error: uErr } = await admin
    .from("esi_moment_collab_invites")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", input.inviteId)
    .select("*")
    .single();
  if (uErr) throw new Error(uErr.message);
  return mapRow(updated as Record<string, unknown>);
}

/** Moment ids where the viewer has an accepted remake collab invite. */
export async function listAcceptedCollabMomentIdsForUser(userId: string): Promise<Set<string>> {
  const out = new Set<string>();
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return out;
  const { data, error } = await admin
    .from("esi_moment_collab_invites")
    .select("source_moment_id")
    .eq("invitee_user_id", userId)
    .eq("status", "accepted")
    .limit(200);
  if (error) {
    if (!missing(error.message)) console.error("[collab accepted]", error.message);
    return out;
  }
  for (const row of data ?? []) out.add(String(row.source_moment_id));
  return out;
}

/** True when user may append process: owner, accepted collab, or vault collaborator. */
export async function canUserAddProcessToMoment(input: {
  momentId: string;
  userId: string;
}): Promise<boolean> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return false;

  const { data: moment, error } = await admin
    .from("esi_profile_moments")
    .select("id, user_id, project_id")
    .eq("id", input.momentId)
    .maybeSingle();
  if (error || !moment) return false;
  if (String(moment.user_id) === input.userId) return true;

  const { data: collab } = await admin
    .from("esi_moment_collab_invites")
    .select("id")
    .eq("source_moment_id", input.momentId)
    .eq("invitee_user_id", input.userId)
    .eq("status", "accepted")
    .maybeSingle();
  if (collab?.id) return true;

  const projectId = moment.project_id != null ? String(moment.project_id) : "";
  if (!projectId) return false;

  const { data: owner } = await admin
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("owner_id", input.userId)
    .maybeSingle();
  if (owner?.id) return true;

  const { data: pc } = await admin
    .from("project_collaborators")
    .select("role")
    .eq("project_id", projectId)
    .eq("user_id", input.userId)
    .maybeSingle();
  const role = String(pc?.role ?? "");
  return role === "maintainer" || role === "contributor" || role === "reviewer";
}
