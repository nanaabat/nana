import { listProcessStampsForMoments, replaceMomentProcessStamps } from "@/lib/db/process-stamps";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { ProcessStampDraft, ProcessStampRecord } from "@/types/profile";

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
  inviteeDisplayName?: string;
  sourceCaption?: string;
  inviteMode?: "remake" | "lane" | "collaborator";
  assignedTypeIndex?: number;
};

export type MomentCollabRosterPerson = {
  inviteId: string;
  userId: string;
  handle?: string;
  displayName?: string;
  inviteMode: "remake" | "lane" | "collaborator";
  assignedTypeIndex?: number;
  status: "pending" | "accepted";
};

function missing(message: string): boolean {
  return /esi_moment_collab_invites|relation|does not exist/i.test(message);
}

function mapRow(raw: Record<string, unknown>): MomentCollabInvite {
  const assigned =
    raw.assigned_type_index != null && Number.isFinite(Number(raw.assigned_type_index))
      ? Math.max(0, Math.min(2, Math.floor(Number(raw.assigned_type_index))))
      : undefined;
  return {
    id: String(raw.id),
    sourceMomentId: String(raw.source_moment_id),
    inviterUserId: String(raw.inviter_user_id),
    inviteeUserId: String(raw.invitee_user_id),
    status: raw.status as MomentCollabInvite["status"],
    acceptedMomentId: raw.accepted_moment_id != null ? String(raw.accepted_moment_id) : undefined,
    note: raw.note != null ? String(raw.note) : undefined,
    createdAt: String(raw.created_at),
    inviteMode:
      raw.invite_mode === "lane"
        ? "lane"
        : raw.invite_mode === "collaborator"
          ? "collaborator"
          : "remake",
    assignedTypeIndex: assigned,
  };
}

export async function createMomentCollabInvite(input: {
  sourceMomentId: string;
  inviterUserId: string;
  inviteeUserId: string;
  note?: string;
  inviteMode?: "remake" | "lane" | "collaborator";
  assignedTypeIndex?: number;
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

  const inviteMode =
    input.inviteMode === "lane"
      ? "lane"
      : input.inviteMode === "collaborator"
        ? "collaborator"
        : "remake";
  const typeIndex =
    inviteMode === "lane" && input.assignedTypeIndex != null
      ? Math.max(0, Math.min(2, Math.floor(input.assignedTypeIndex)))
      : null;

  // Idempotent: project auto-attach (or a prior accept) already made them a co-author.
  if (inviteMode === "collaborator") {
    const { data: existingAccepted } = await admin
      .from("esi_moment_collab_invites")
      .select("*")
      .eq("source_moment_id", input.sourceMomentId)
      .eq("invitee_user_id", input.inviteeUserId)
      .eq("invite_mode", "collaborator")
      .eq("status", "accepted")
      .maybeSingle();
    if (existingAccepted) {
      return mapRow(existingAccepted as Record<string, unknown>);
    }
  }

  if (inviteMode === "lane") {
    const {
      listLaneAssignmentsForMoments,
      setMomentCollabMode,
      upsertLaneAssignment,
    } = await import("@/lib/db/moment-lane-collab");
    const { isLaneSeatTaken } = await import("@/lib/ii1/process-fill-type");
    await setMomentCollabMode(input.sourceMomentId, "lane_triptych");
    await upsertLaneAssignment({
      momentId: input.sourceMomentId,
      typeIndex: 0,
      userId: input.inviterUserId,
      invitedBy: input.inviterUserId,
      status: "active",
    });
    if (typeIndex == null) {
      throw new Error("Lane collab requires assignedTypeIndex (1 or 2)");
    }
    if (typeIndex === 0) {
      throw new Error("Lane T1 is reserved for the post owner");
    }
    const seats = (await listLaneAssignmentsForMoments([input.sourceMomentId])).get(
      input.sourceMomentId,
    );
    if (seats && isLaneSeatTaken(seats, typeIndex)) {
      throw new Error(
        `Lane T${typeIndex + 1} already has @username. Remove them first, then invite.`,
      );
    }
    const { data: pendingLane } = await admin
      .from("esi_moment_collab_invites")
      .select("id")
      .eq("source_moment_id", input.sourceMomentId)
      .eq("status", "pending")
      .eq("invite_mode", "lane")
      .eq("assigned_type_index", typeIndex)
      .maybeSingle();
    if (pendingLane?.id) {
      throw new Error(
        `Lane T${typeIndex + 1} already has a pending invite. Cancel it first, then invite.`,
      );
    }
  }

  const { data, error } = await admin
    .from("esi_moment_collab_invites")
    .insert({
      source_moment_id: input.sourceMomentId,
      inviter_user_id: input.inviterUserId,
      invitee_user_id: input.inviteeUserId,
      note: input.note?.trim().slice(0, 280) || null,
      status: "pending",
      invite_mode: inviteMode,
      assigned_type_index: typeIndex,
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
      .select("user_id, handle, display_name")
      .in("user_id", userIds);
    const byId = new Map(
      (profiles ?? []).map((p) => [
        String(p.user_id),
        { handle: String(p.handle), displayName: String(p.display_name ?? p.handle) },
      ]),
    );
    for (const inv of invites) {
      inv.inviterHandle = byId.get(inv.inviterUserId)?.handle;
      inv.inviteeHandle = byId.get(inv.inviteeUserId)?.handle;
      inv.inviteeDisplayName = byId.get(inv.inviteeUserId)?.displayName;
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

export function processStampRecordsToDrafts(records: ProcessStampRecord[]): ProcessStampDraft[] {
  return records.map((r) => ({
    label: r.label,
    faceMediaUrl: r.faceMediaUrl,
    faceMediaKind: r.faceMediaKind,
    options: (r.options ?? []).map((o) => ({
      label: o.label,
      mediaUrl: o.mediaUrl,
      mediaKind: o.mediaKind,
      sortOrder: o.sortOrder,
    })),
  }));
}

export async function acceptMomentCollabInviteWithLane(input: {
  inviteId: string;
  inviteeUserId: string;
}): Promise<{ invite: MomentCollabInvite }> {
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

  const sourceMomentId = String(row.source_moment_id);
  const typeIndex = Math.max(0, Math.min(2, Number(row.assigned_type_index ?? 1)));
  if (typeIndex === 0) throw new Error("Invalid lane assignment");

  const { upsertLaneAssignment } = await import("@/lib/db/moment-lane-collab");
  await upsertLaneAssignment({
    momentId: sourceMomentId,
    typeIndex,
    userId: input.inviteeUserId,
    invitedBy: String(row.inviter_user_id),
    status: "active",
  });

  const { data: updated, error: uErr } = await admin
    .from("esi_moment_collab_invites")
    .update({
      status: "accepted",
      accepted_moment_id: sourceMomentId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.inviteId)
    .select("*")
    .single();
  if (uErr) throw new Error(uErr.message);

  return { invite: mapRow(updated as Record<string, unknown>) };
}

export async function acceptMomentCollabInviteAsCollaborator(input: {
  inviteId: string;
  inviteeUserId: string;
}): Promise<{ invite: MomentCollabInvite }> {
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

  const sourceMomentId = String(row.source_moment_id);
  const { data: updated, error: uErr } = await admin
    .from("esi_moment_collab_invites")
    .update({
      status: "accepted",
      accepted_moment_id: sourceMomentId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.inviteId)
    .select("*")
    .single();
  if (uErr) throw new Error(uErr.message);
  return { invite: mapRow(updated as Record<string, unknown>) };
}

export async function acceptMomentCollabInviteWithRemake(input: {
  inviteId: string;
  inviteeUserId: string;
}): Promise<{ invite: MomentCollabInvite; remakeMomentId: string }> {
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

  const sourceMomentId = String(row.source_moment_id);
  const inviterUserId = String(row.inviter_user_id);

  const { data: source, error: sourceErr } = await admin
    .from("esi_profile_moments")
    .select("id, user_id, caption, media_url, media_kind, project_id, kind, visibility")
    .eq("id", sourceMomentId)
    .maybeSingle();
  if (sourceErr) throw new Error(sourceErr.message);
  if (!source) throw new Error("Source post not found");

  const { data: inviterProfile } = await admin
    .from("esi_profiles")
    .select("handle")
    .eq("user_id", inviterUserId)
    .maybeSingle();
  const inviterHandle = inviterProfile?.handle ? String(inviterProfile.handle) : "creator";

  const { createProfileMoment } = await import("@/lib/db/profiles");
  const { requireIi1CadAttachAccess } = await import("@/lib/ii1/cad-attach");
  const sourceCaption = String(source.caption ?? "").trim();
  const remakeCaption = `Remake of @${inviterHandle}${sourceCaption ? ` · ${sourceCaption}` : ""}`.slice(
    0,
    480,
  );

  const sourceKind = (source.kind as "media" | "project" | "live" | "behind") ?? "media";
  const sourceProjectId = source.project_id != null ? String(source.project_id) : undefined;
  const paid = await requireIi1CadAttachAccess({ userId: input.inviteeUserId });
  const remakePaid = paid.ok;
  const remake = await createProfileMoment({
    userId: input.inviteeUserId,
    kind: remakePaid ? sourceKind : "media",
    visibility: "public",
    caption: remakeCaption,
    projectId: remakePaid ? sourceProjectId : undefined,
    mediaUrl: source.media_url != null ? String(source.media_url) : undefined,
    mediaKind:
      source.media_kind === "video"
        ? "video"
        : source.media_kind === "photo" || source.media_kind === "image"
          ? "photo"
          : undefined,
  });

  const sourceStamps = await listProcessStampsForMoments([sourceMomentId]).then(
    (map) => map.get(sourceMomentId) ?? [],
  );
  if (sourceStamps.length > 0) {
    const drafts = processStampRecordsToDrafts(sourceStamps);
    await replaceMomentProcessStamps({
      momentId: remake.id,
      ownerUserId: input.inviteeUserId,
      drafts,
      inheritMediaUrl: remake.mediaUrl ?? undefined,
      inheritMediaKind: remake.mediaKind,
    });
  }

  const { data: updated, error: uErr } = await admin
    .from("esi_moment_collab_invites")
    .update({
      status: "accepted",
      accepted_moment_id: remake.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.inviteId)
    .select("*")
    .single();
  if (uErr) throw new Error(uErr.message);

  return {
    invite: mapRow(updated as Record<string, unknown>),
    remakeMomentId: remake.id,
  };
}

export async function respondMomentCollabInvite(input: {
  inviteId: string;
  inviteeUserId: string;
  accept: boolean;
}): Promise<MomentCollabInvite> {
  if (input.accept) {
    const admin = createSupabaseServiceRoleClient();
    if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
    const { data: row } = await admin
      .from("esi_moment_collab_invites")
      .select("invite_mode")
      .eq("id", input.inviteId)
      .maybeSingle();
    const mode = String(row?.invite_mode ?? "remake");
    if (mode === "lane") {
      const { invite } = await acceptMomentCollabInviteWithLane({
        inviteId: input.inviteId,
        inviteeUserId: input.inviteeUserId,
      });
      return invite;
    }
    if (mode === "collaborator") {
      const { invite } = await acceptMomentCollabInviteAsCollaborator({
        inviteId: input.inviteId,
        inviteeUserId: input.inviteeUserId,
      });
      return invite;
    }
    const { invite } = await acceptMomentCollabInviteWithRemake({
      inviteId: input.inviteId,
      inviteeUserId: input.inviteeUserId,
    });
    return invite;
  }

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

  const { data: updated, error: uErr } = await admin
    .from("esi_moment_collab_invites")
    .update({ status: "declined", updated_at: new Date().toISOString() })
    .eq("id", input.inviteId)
    .select("*")
    .single();
  if (uErr) throw new Error(uErr.message);
  return mapRow(updated as Record<string, unknown>);
}

/** Moment ids where the viewer may append process (source + accepted remake). */
export async function listAcceptedCollabMomentIdsForUser(userId: string): Promise<Set<string>> {
  const out = new Set<string>();
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return out;
  const { data, error } = await admin
    .from("esi_moment_collab_invites")
    .select("source_moment_id, accepted_moment_id")
    .eq("invitee_user_id", userId)
    .eq("status", "accepted")
    .limit(200);
  if (error) {
    if (!missing(error.message)) console.error("[collab accepted]", error.message);
    return out;
  }
  for (const row of data ?? []) {
    out.add(String(row.source_moment_id));
    if (row.accepted_moment_id) out.add(String(row.accepted_moment_id));
  }
  return out;
}

export type MomentPostCollaborator = {
  momentId: string;
  userId: string;
  handle?: string;
  displayName?: string;
  avatarUrl?: string;
  inviteMode: "collaborator" | "lane";
};

/**
 * Accepted whole-post and lane collaborators for header bubbles.
 * Remake invitees are not co-authors of the source post.
 */
export async function listAcceptedPostCollaboratorsForMoments(
  momentIds: string[],
): Promise<Map<string, MomentPostCollaborator[]>> {
  const out = new Map<string, MomentPostCollaborator[]>();
  if (momentIds.length === 0) return out;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return out;

  const { data, error } = await admin
    .from("esi_moment_collab_invites")
    .select("source_moment_id, invitee_user_id, invite_mode")
    .in("source_moment_id", momentIds.slice(0, 100))
    .eq("status", "accepted")
    .in("invite_mode", ["collaborator", "lane"]);

  if (error) {
    if (!missing(error.message)) console.error("[collab roster]", error.message);
    return out;
  }

  const userIds = [...new Set((data ?? []).map((r) => String(r.invitee_user_id)))];
  const profiles = new Map<string, { handle: string; displayName: string; avatarUrl?: string }>();
  if (userIds.length > 0) {
    const { data: rows } = await admin
      .from("esi_profiles")
      .select("user_id, handle, display_name, avatar_url")
      .in("user_id", userIds);
    for (const p of rows ?? []) {
      profiles.set(String(p.user_id), {
        handle: String(p.handle),
        displayName: String(p.display_name ?? p.handle),
        avatarUrl: p.avatar_url != null ? String(p.avatar_url) : undefined,
      });
    }
  }

  for (const row of data ?? []) {
    const mode = String(row.invite_mode);
    if (mode !== "collaborator" && mode !== "lane") continue;
    const momentId = String(row.source_moment_id);
    const userId = String(row.invitee_user_id);
    const profile = profiles.get(userId);
    const item: MomentPostCollaborator = {
      momentId,
      userId,
      handle: profile?.handle,
      displayName: profile?.displayName,
      avatarUrl: profile?.avatarUrl,
      inviteMode: mode,
    };
    const list = out.get(momentId) ?? [];
    if (!list.some((c) => c.userId === userId)) list.push(item);
    out.set(momentId, list);
  }
  return out;
}

/** Source posts that should appear on the invitee's profile grid (Instagram collab + lane). */
export async function listProfileCollabMomentIdsForUser(userId: string): Promise<string[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("esi_moment_collab_invites")
    .select("source_moment_id, invite_mode")
    .eq("invitee_user_id", userId)
    .eq("status", "accepted")
    .in("invite_mode", ["collaborator", "lane"])
    .limit(80);
  if (error) {
    if (!missing(error.message)) console.error("[collab profile]", error.message);
    return [];
  }
  return [...new Set((data ?? []).map((row) => String(row.source_moment_id)))];
}

/** Owner view: accepted collaborators + pending invites for one post. */
export async function listMomentCollabRoster(input: {
  momentId: string;
  ownerUserId: string;
}): Promise<{ accepted: MomentCollabRosterPerson[]; pending: MomentCollabRosterPerson[] }> {
  const empty = { accepted: [] as MomentCollabRosterPerson[], pending: [] as MomentCollabRosterPerson[] };
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return empty;

  const { data: moment, error: mErr } = await admin
    .from("esi_profile_moments")
    .select("id, user_id")
    .eq("id", input.momentId)
    .maybeSingle();
  if (mErr) throw new Error(mErr.message);
  if (!moment) throw new Error("Moment not found");
  if (String(moment.user_id) !== input.ownerUserId) {
    throw new Error("Only the post owner can manage collaborators");
  }

  const { data, error } = await admin
    .from("esi_moment_collab_invites")
    .select("*")
    .eq("source_moment_id", input.momentId)
    .in("status", ["pending", "accepted"])
    .order("created_at", { ascending: false })
    .limit(80);
  if (error) {
    if (missing(error.message)) return empty;
    throw new Error(error.message);
  }

  const invites = (data ?? []).map((r) => mapRow(r as Record<string, unknown>));
  const userIds = [...new Set(invites.map((i) => i.inviteeUserId))];
  const profiles = new Map<string, { handle: string; displayName: string }>();
  if (userIds.length > 0) {
    const { data: rows } = await admin
      .from("esi_profiles")
      .select("user_id, handle, display_name")
      .in("user_id", userIds);
    for (const p of rows ?? []) {
      profiles.set(String(p.user_id), {
        handle: String(p.handle),
        displayName: String(p.display_name ?? p.handle),
      });
    }
  }

  const accepted: MomentCollabRosterPerson[] = [];
  const pending: MomentCollabRosterPerson[] = [];
  for (const inv of invites) {
    if (inv.inviteMode === "remake") continue;
    const profile = profiles.get(inv.inviteeUserId);
    const person: MomentCollabRosterPerson = {
      inviteId: inv.id,
      userId: inv.inviteeUserId,
      handle: profile?.handle,
      displayName: profile?.displayName,
      inviteMode: inv.inviteMode ?? "collaborator",
      assignedTypeIndex: inv.assignedTypeIndex,
      status: inv.status === "accepted" ? "accepted" : "pending",
    };
    if (person.status === "accepted") accepted.push(person);
    else pending.push(person);
  }
  return { accepted, pending };
}

/** Owner cancels a pending invite (does not delete history; status → revoked). */
export async function revokeMomentCollabInvite(input: {
  inviteId: string;
  ownerUserId: string;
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
  if (String(row.inviter_user_id) !== input.ownerUserId) throw new Error("Forbidden");
  if (String(row.status) !== "pending") throw new Error("Invite is no longer pending");

  const { data: updated, error: uErr } = await admin
    .from("esi_moment_collab_invites")
    .update({ status: "revoked", updated_at: new Date().toISOString() })
    .eq("id", input.inviteId)
    .select("*")
    .single();
  if (uErr) throw new Error(uErr.message);
  return mapRow(updated as Record<string, unknown>);
}

/** Owner removes an accepted collaborator or lane partner from this post. */
export async function removeMomentCollaborator(input: {
  momentId: string;
  ownerUserId: string;
  collaboratorUserId: string;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { data: moment, error: mErr } = await admin
    .from("esi_profile_moments")
    .select("id, user_id")
    .eq("id", input.momentId)
    .maybeSingle();
  if (mErr) throw new Error(mErr.message);
  if (!moment) throw new Error("Moment not found");
  if (String(moment.user_id) !== input.ownerUserId) {
    throw new Error("Only the post owner can remove collaborators");
  }
  if (input.collaboratorUserId === input.ownerUserId) {
    throw new Error("Cannot remove yourself");
  }

  const { error: uErr } = await admin
    .from("esi_moment_collab_invites")
    .update({ status: "revoked", updated_at: new Date().toISOString() })
    .eq("source_moment_id", input.momentId)
    .eq("invitee_user_id", input.collaboratorUserId)
    .eq("status", "accepted")
    .in("invite_mode", ["collaborator", "lane"]);
  if (uErr) {
    if (missing(uErr.message)) return;
    throw new Error(uErr.message);
  }

  const { clearLaneAssignmentForUser } = await import("@/lib/db/moment-lane-collab");
  await clearLaneAssignmentForUser({
    momentId: input.momentId,
    userId: input.collaboratorUserId,
  });
}

/** Invitee leaves an accepted collab / lane seat on the source post. */
export async function leaveMomentCollab(input: {
  momentId: string;
  collaboratorUserId: string;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { data: moment, error: mErr } = await admin
    .from("esi_profile_moments")
    .select("id, user_id")
    .eq("id", input.momentId)
    .maybeSingle();
  if (mErr) throw new Error(mErr.message);
  if (!moment) throw new Error("Moment not found");
  if (String(moment.user_id) === input.collaboratorUserId) {
    throw new Error("Owners cannot leave their own post");
  }

  const { data: rows, error } = await admin
    .from("esi_moment_collab_invites")
    .select("id")
    .eq("source_moment_id", input.momentId)
    .eq("invitee_user_id", input.collaboratorUserId)
    .eq("status", "accepted")
    .in("invite_mode", ["collaborator", "lane"])
    .limit(5);
  if (error) {
    if (missing(error.message)) return;
    throw new Error(error.message);
  }
  if (!rows?.length) {
    throw new Error("You are not a collaborator on this post");
  }

  const { error: uErr } = await admin
    .from("esi_moment_collab_invites")
    .update({ status: "revoked", updated_at: new Date().toISOString() })
    .eq("source_moment_id", input.momentId)
    .eq("invitee_user_id", input.collaboratorUserId)
    .eq("status", "accepted")
    .in("invite_mode", ["collaborator", "lane"]);
  if (uErr) {
    if (missing(uErr.message)) return;
    throw new Error(uErr.message);
  }

  const { clearLaneAssignmentForUser } = await import("@/lib/db/moment-lane-collab");
  await clearLaneAssignmentForUser({
    momentId: input.momentId,
    userId: input.collaboratorUserId,
  });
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
    .select("id, user_id, project_id, collab_mode")
    .eq("id", input.momentId)
    .maybeSingle();
  if (error || !moment) return false;
  if (String(moment.user_id) === input.userId) return true;

  const collabMode = String(moment.collab_mode ?? "none");
  if (collabMode === "lane_triptych") {
    const { assignedLaneForUser } = await import("@/lib/db/moment-lane-collab");
    return (await assignedLaneForUser(input.momentId, input.userId)) != null;
  }

  const { data: collab } = await admin
    .from("esi_moment_collab_invites")
    .select("id, source_moment_id, accepted_moment_id")
    .eq("invitee_user_id", input.userId)
    .eq("status", "accepted")
    .or(`source_moment_id.eq.${input.momentId},accepted_moment_id.eq.${input.momentId}`)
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
