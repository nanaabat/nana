import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  resolveViewerAuthorRelation,
  type RelationMap,
} from "@/lib/social/relationship-feed";
import {
  FOLLOWER_EDGE_TYPES,
  isSocialEdgeType,
  isSocialStanceType,
  type FollowerUser,
  type FollowingUser,
  type SocialCounts,
  type SocialEdgeType,
  type SocialStanceType,
  type ViewerAuthorRelation,
} from "@/lib/social/relationship-types";

function missing(message: string): boolean {
  return /esi_social_edges|esi_social_followers_public|relation|does not exist/i.test(message);
}

export function emptySocialCounts(): SocialCounts {
  return { friends: 0, haters: 0, lovers: 0, followers: 0, following: 0 };
}

/**
 * II.I + Line person graph counts (esi_social_edges).
 * Vault followers/following live in esi_vault_follows (see vault-follows.ts).
 * Never mix the two graphs in profile stats.
 */
export async function getSocialCountsForUser(userId: string): Promise<SocialCounts> {
  const empty = emptySocialCounts();
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return empty;

  try {
    const [friends, haters, lovers, following, followerRows] = await Promise.all([
      admin
        .from("esi_social_edges")
        .select("from_user_id", { count: "exact", head: true })
        .eq("to_user_id", userId)
        .eq("edge_type", "friend"),
      admin
        .from("esi_social_edges")
        .select("from_user_id", { count: "exact", head: true })
        .eq("to_user_id", userId)
        .eq("edge_type", "hater"),
      admin
        .from("esi_social_edges")
        .select("from_user_id", { count: "exact", head: true })
        .eq("to_user_id", userId)
        .eq("edge_type", "lover"),
      admin
        .from("esi_social_edges")
        .select("to_user_id", { count: "exact", head: true })
        .eq("from_user_id", userId)
        .eq("edge_type", "following"),
      // Distinct people with following or stance. Never select edge_type for clients.
      admin
        .from("esi_social_edges")
        .select("from_user_id")
        .eq("to_user_id", userId)
        .in("edge_type", [...FOLLOWER_EDGE_TYPES]),
    ]);

    for (const res of [friends, haters, lovers, following, followerRows]) {
      if (res.error) {
        if (missing(res.error.message)) return empty;
        throw new Error(res.error.message);
      }
    }

    const followerIds = new Set(
      (followerRows.data ?? []).map((row) => String(row.from_user_id)),
    );

    return {
      friends: friends.count ?? 0,
      haters: haters.count ?? 0,
      lovers: lovers.count ?? 0,
      followers: followerIds.size,
      following: following.count ?? 0,
    };
  } catch (err) {
    if (err instanceof Error && missing(err.message)) return empty;
    throw err;
  }
}

/**
 * Public followers list: people with an incoming following or stance edge.
 * Returns identities only. Never edge_type / kind.
 */
export async function listFollowerUsers(userId: string, limit = 100): Promise<FollowerUser[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  let ids: string[] = [];

  // Prefer edges + FOLLOWER_EDGE_TYPES so list matches counts even before the
  // public view migration that adds `following` is applied on Supabase.
  const { data: edges, error } = await admin
    .from("esi_social_edges")
    .select("from_user_id, created_at")
    .eq("to_user_id", userId)
    .in("edge_type", [...FOLLOWER_EDGE_TYPES])
    .order("created_at", { ascending: false })
    .limit(limit * 3);

  if (!error && edges) {
    const seen = new Set<string>();
    for (const edge of edges) {
      const id = String(edge.from_user_id);
      if (seen.has(id)) continue;
      seen.add(id);
      ids.push(id);
      if (ids.length >= limit) break;
    }
  } else if (error && missing(error.message)) {
    const fromView = await admin
      .from("esi_social_followers_public")
      .select("follower_user_id, first_marked_at")
      .eq("profile_user_id", userId)
      .order("first_marked_at", { ascending: false })
      .limit(limit);
    if (!fromView.error && fromView.data) {
      ids = fromView.data.map((row) => String(row.follower_user_id));
    } else if (fromView.error && !missing(fromView.error.message)) {
      throw new Error(fromView.error.message);
    }
  } else if (error) {
    throw new Error(error.message);
  }

  if (ids.length === 0) return [];

  const { data: profiles, error: profileError } = await admin
    .from("esi_profiles")
    .select("user_id, handle, display_name, avatar_url")
    .in("user_id", ids);

  if (profileError) {
    if (missing(profileError.message)) return [];
    throw new Error(profileError.message);
  }

  const byId = new Map(
    (profiles ?? []).map((p) => [
      String(p.user_id),
      {
        handle: String(p.handle),
        displayName: String(p.display_name),
        avatarUrl: p.avatar_url != null ? String(p.avatar_url) : undefined,
      } satisfies FollowerUser,
    ]),
  );

  const out: FollowerUser[] = [];
  for (const id of ids) {
    const user = byId.get(id);
    if (user) out.push(user);
  }
  return out;
}

/** Owner-only lovers list: people with an incoming lover stance. Identities only. */
export async function listLoverUsers(userId: string, limit = 100): Promise<FollowerUser[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data: edges, error } = await admin
    .from("esi_social_edges")
    .select("from_user_id, created_at")
    .eq("to_user_id", userId)
    .eq("edge_type", "lover")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    if (missing(error.message)) return [];
    throw new Error(error.message);
  }

  const ids = (edges ?? []).map((e) => String(e.from_user_id));
  if (ids.length === 0) return [];

  const { data: profiles, error: profileError } = await admin
    .from("esi_profiles")
    .select("user_id, handle, display_name, avatar_url")
    .in("user_id", ids);

  if (profileError) {
    if (missing(profileError.message)) return [];
    throw new Error(profileError.message);
  }

  const byId = new Map(
    (profiles ?? []).map((p) => [
      String(p.user_id),
      {
        handle: String(p.handle),
        displayName: String(p.display_name),
        avatarUrl: p.avatar_url != null ? String(p.avatar_url) : undefined,
      } satisfies FollowerUser,
    ]),
  );

  const out: FollowerUser[] = [];
  for (const id of ids) {
    const user = byId.get(id);
    if (user) out.push(user);
  }
  return out;
}

/** Following list may reveal usernames (outgoing follows). */
export async function listFollowingUsers(userId: string, limit = 100): Promise<FollowingUser[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data: edges, error } = await admin
    .from("esi_social_edges")
    .select("to_user_id")
    .eq("from_user_id", userId)
    .eq("edge_type", "following")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    if (missing(error.message)) return [];
    throw new Error(error.message);
  }

  const ids = (edges ?? []).map((e) => String(e.to_user_id));
  if (ids.length === 0) return [];

  const { data: profiles, error: profileError } = await admin
    .from("esi_profiles")
    .select("user_id, handle, display_name, avatar_url")
    .in("user_id", ids);

  if (profileError) {
    if (missing(profileError.message)) return [];
    throw new Error(profileError.message);
  }

  const byId = new Map(
    (profiles ?? []).map((p) => [
      String(p.user_id),
      {
        handle: String(p.handle),
        displayName: String(p.display_name),
        avatarUrl: p.avatar_url != null ? String(p.avatar_url) : undefined,
      } satisfies FollowingUser,
    ]),
  );

  const out: FollowingUser[] = [];
  for (const id of ids) {
    const user = byId.get(id);
    if (user) out.push(user);
  }
  return out;
}

export async function getEdgesFromUser(
  fromUserId: string,
  toUserIds: string[],
): Promise<Array<{ to_user_id: string; edge_type: SocialEdgeType }>> {
  if (toUserIds.length === 0) return [];
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data, error } = await admin
    .from("esi_social_edges")
    .select("to_user_id, edge_type")
    .eq("from_user_id", fromUserId)
    .in("to_user_id", toUserIds);

  if (error) {
    if (missing(error.message)) return [];
    throw new Error(error.message);
  }

  return (data ?? [])
    .map((row) => {
      const edge_type = String(row.edge_type);
      if (!isSocialEdgeType(edge_type)) return null;
      return { to_user_id: String(row.to_user_id), edge_type };
    })
    .filter((r): r is { to_user_id: string; edge_type: SocialEdgeType } => r != null);
}

/** Map author user_id → relation, then remap to handle keys for feed shaping. */
export async function buildViewerRelationMap(opts: {
  viewerUserId: string;
  authors: Array<{ userId: string; handle: string }>;
}): Promise<RelationMap> {
  const states = await buildViewerAuthorStates(opts);
  const map: RelationMap = new Map();
  for (const [handle, state] of states) {
    map.set(handle, state.relation);
  }
  return map;
}

/** Handle (lower) → relation + following edge for feed cards and Follow UI. */
export async function buildViewerAuthorStates(opts: {
  viewerUserId: string;
  authors: Array<{ userId: string; handle: string }>;
}): Promise<Map<string, { relation: ViewerAuthorRelation; following: boolean }>> {
  const map = new Map<string, { relation: ViewerAuthorRelation; following: boolean }>();
  if (!opts.viewerUserId || opts.authors.length === 0) return map;

  const edges = await getEdgesFromUser(
    opts.viewerUserId,
    opts.authors.map((a) => a.userId),
  );

  const byTarget = new Map<string, { following: boolean; stance: SocialStanceType | null }>();
  for (const edge of edges) {
    const cur = byTarget.get(edge.to_user_id) ?? { following: false, stance: null };
    if (edge.edge_type === "following") cur.following = true;
    else if (isSocialStanceType(edge.edge_type)) cur.stance = edge.edge_type;
    byTarget.set(edge.to_user_id, cur);
  }

  for (const author of opts.authors) {
    const cur = byTarget.get(author.userId) ?? { following: false, stance: null };
    const relation = resolveViewerAuthorRelation(cur);
    map.set(author.handle.toLowerCase(), { relation, following: cur.following });
  }
  return map;
}

export async function getViewerRelationToUser(
  viewerUserId: string,
  targetUserId: string,
): Promise<ViewerAuthorRelation> {
  if (viewerUserId === targetUserId) return "none";
  const edges = await getEdgesFromUser(viewerUserId, [targetUserId]);
  let following = false;
  let stance: SocialStanceType | null = null;
  for (const edge of edges) {
    if (edge.edge_type === "following") following = true;
    else if (isSocialStanceType(edge.edge_type)) stance = edge.edge_type;
  }
  return resolveViewerAuthorRelation({ following, stance });
}

export async function setSocialEdge(opts: {
  fromUserId: string;
  toUserId: string;
  edgeType: SocialEdgeType;
  on: boolean;
}): Promise<void> {
  if (opts.fromUserId === opts.toUserId) {
    throw new Error("Cannot relate to yourself");
  }
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  if (!opts.on) {
    const { error } = await admin
      .from("esi_social_edges")
      .delete()
      .eq("from_user_id", opts.fromUserId)
      .eq("to_user_id", opts.toUserId)
      .eq("edge_type", opts.edgeType);
    if (error && !missing(error.message)) throw new Error(error.message);
    return;
  }

  if (isSocialStanceType(opts.edgeType)) {
    // Clear other stances first (friend/hater/lover are mutually exclusive).
    const { error: clearError } = await admin
      .from("esi_social_edges")
      .delete()
      .eq("from_user_id", opts.fromUserId)
      .eq("to_user_id", opts.toUserId)
      .in("edge_type", ["friend", "hater", "lover"]);
    if (clearError && !missing(clearError.message)) throw new Error(clearError.message);
  }

  const { error } = await admin.from("esi_social_edges").upsert(
    {
      from_user_id: opts.fromUserId,
      to_user_id: opts.toUserId,
      edge_type: opts.edgeType,
    },
    { onConflict: "from_user_id,to_user_id,edge_type" },
  );
  if (error && !missing(error.message)) throw new Error(error.message);
}

export type ViewerEdgeState = {
  following: boolean;
  stance: SocialStanceType | null;
};

export async function getViewerEdgeState(
  viewerUserId: string,
  targetUserId: string,
): Promise<ViewerEdgeState> {
  const edges = await getEdgesFromUser(viewerUserId, [targetUserId]);
  let following = false;
  let stance: SocialStanceType | null = null;
  for (const edge of edges) {
    if (edge.edge_type === "following") following = true;
    else if (isSocialStanceType(edge.edge_type)) stance = edge.edge_type;
  }
  return { following, stance };
}
