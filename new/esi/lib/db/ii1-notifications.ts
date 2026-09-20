import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

function missing(message: string): boolean {
  return /esi_social_notifications|does not exist|relation/i.test(message);
}

export type SocialNotificationKind =
  | "like"
  | "save"
  | "repost"
  | "fork"
  | "message"
  | "comment"
  | "comment_reply"
  | "comment_like"
  | "collab_invite"
  | "collab_accept"
  | "process_continue"
  | "zip_proposed"
  | "tag"
  | "line";
export type SocialNotificationTargetKind =
  | "moment"
  | "project"
  | "dm_thread"
  | "comment"
  | "line"
  | "chain_request"
  | "group_chain"
  | "lounge"
  | "beta";

export type SocialNotificationRow = {
  id: string;
  recipientId: string;
  actorId: string;
  kind: SocialNotificationKind;
  targetId: string;
  targetKind: SocialNotificationTargetKind;
  readAt: string | null;
  createdAt: string;
  actorHandle?: string;
  actorDisplayName?: string;
  actorAvatarUrl?: string;
  targetThumbUrl?: string;
  targetTitle?: string;
};

export async function createSocialNotification(input: {
  recipientId: string;
  actorId: string;
  kind: SocialNotificationKind;
  targetId: string;
  targetKind?: SocialNotificationTargetKind;
}): Promise<void> {
  if (!input.recipientId || !input.actorId || input.recipientId === input.actorId) return;
  if (!input.targetId) return;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;

  const targetKind = input.targetKind ?? "moment";

  // Replace any prior row for this actor/kind/target (including read) so the unique
  // constraint acts as an upsert and new DMs can re-alert after the last one was seen.
  await admin
    .from("esi_social_notifications")
    .delete()
    .eq("recipient_id", input.recipientId)
    .eq("actor_id", input.actorId)
    .eq("kind", input.kind)
    .eq("target_id", input.targetId);

  const { error } = await admin.from("esi_social_notifications").insert({
    recipient_id: input.recipientId,
    actor_id: input.actorId,
    kind: input.kind,
    target_id: input.targetId,
    target_kind: targetKind,
  });

  if (error && !missing(error.message)) {
    console.error("[createSocialNotification]", error.message);
  }
}

export async function listSocialNotificationsForUser(
  userId: string,
  limit = 40,
): Promise<SocialNotificationRow[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data, error } = await admin
    .from("esi_social_notifications")
    .select("id, recipient_id, actor_id, kind, target_id, target_kind, read_at, created_at")
    .eq("recipient_id", userId)
    .order("created_at", { ascending: false })
    .limit(Math.min(80, Math.max(limit, 1)));

  if (error) {
    if (missing(error.message)) return [];
    throw new Error(error.message);
  }

  const rows = data ?? [];
  const actorIds = [...new Set(rows.map((r) => String(r.actor_id)))];
  const profileById = new Map<string, { handle: string; displayName: string; avatarUrl?: string }>();

  if (actorIds.length > 0) {
    const { data: profiles } = await admin
      .from("esi_profiles")
      .select("user_id, handle, display_name, avatar_url")
      .in("user_id", actorIds);
    for (const p of profiles ?? []) {
      profileById.set(String(p.user_id), {
        handle: String(p.handle),
        displayName: String(p.display_name ?? p.handle),
        avatarUrl: p.avatar_url != null ? String(p.avatar_url) : undefined,
      });
    }
  }

  return rows.map((r) => {
    const actor = profileById.get(String(r.actor_id));
    return {
      id: String(r.id),
      recipientId: String(r.recipient_id),
      actorId: String(r.actor_id),
      kind: r.kind as SocialNotificationKind,
      targetId: String(r.target_id),
      targetKind: (r.target_kind as SocialNotificationTargetKind) || "moment",
      readAt: r.read_at != null ? String(r.read_at) : null,
      createdAt: String(r.created_at),
      actorHandle: actor?.handle,
      actorDisplayName: actor?.displayName,
      actorAvatarUrl: actor?.avatarUrl,
    };
  });
}

export async function markSocialNotificationsRead(userId: string, ids?: string[]): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;

  let q = admin
    .from("esi_social_notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("recipient_id", userId)
    .is("read_at", null);

  if (ids && ids.length > 0) {
    q = q.in("id", ids);
  }

  const { error } = await q;
  if (error && !missing(error.message)) {
    throw new Error(error.message);
  }
}