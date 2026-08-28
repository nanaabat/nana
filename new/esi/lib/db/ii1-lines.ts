import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { getProfileByHandle, getProfileByUserId } from "@/lib/db/profiles";
import { getViewerEdgeState } from "@/lib/db/social-edges";
import {
  assertLineBody,
  computeLineExpiresAt,
  isLineActive,
  isIi1LineExpiryMode,
  isIi1LineVisibility,
  type Ii1LineExpiryMode,
  type Ii1LineVisibility,
} from "@/lib/ii1/shipped-lines";

function missing(message: string): boolean {
  return /esi_ii1_lines|does not exist|relation/i.test(message);
}

export type Ii1ShippedLine = {
  id: string;
  userId: string;
  body: string;
  expiryMode: Ii1LineExpiryMode;
  expiresAt: string | null;
  archivedAt: string | null;
  visibility: Ii1LineVisibility;
  createdAt: string;
  updatedAt: string;
  active: boolean;
  authorHandle?: string;
  authorDisplayName?: string;
  authorAvatarUrl?: string;
};

type DbRow = {
  id: string;
  user_id: string;
  body: string;
  expiry_mode: string;
  expires_at: string | null;
  archived_at: string | null;
  visibility: string;
  created_at: string;
  updated_at: string;
};

function mapRow(row: DbRow, now = new Date()): Ii1ShippedLine {
  const expiryMode = isIi1LineExpiryMode(row.expiry_mode) ? row.expiry_mode : "until_archived";
  const visibility = isIi1LineVisibility(row.visibility) ? row.visibility : "public";
  const mapped: Ii1ShippedLine = {
    id: String(row.id),
    userId: String(row.user_id),
    body: String(row.body),
    expiryMode,
    expiresAt: row.expires_at ? String(row.expires_at) : null,
    archivedAt: row.archived_at ? String(row.archived_at) : null,
    visibility,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    active: false,
  };
  mapped.active = isLineActive(mapped, now);
  return mapped;
}

export async function createShippedLine(opts: {
  userId: string;
  body: string;
  expiryMode: Ii1LineExpiryMode;
  visibility?: Ii1LineVisibility;
}): Promise<Ii1ShippedLine> {
  const body = assertLineBody(opts.body);
  const createdAt = new Date();
  const expiresAt = computeLineExpiresAt(opts.expiryMode, createdAt);
  const visibility = opts.visibility ?? "public";
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { data, error } = await admin
    .from("esi_ii1_lines")
    .insert({
      user_id: opts.userId,
      body,
      expiry_mode: opts.expiryMode,
      expires_at: expiresAt,
      visibility,
      created_at: createdAt.toISOString(),
      updated_at: createdAt.toISOString(),
    })
    .select(
      "id, user_id, body, expiry_mode, expires_at, archived_at, visibility, created_at, updated_at",
    )
    .single();

  if (error) {
    if (missing(error.message)) throw new Error("Lines tables not migrated yet");
    throw new Error(error.message);
  }
  return mapRow(data as DbRow, createdAt);
}

export async function archiveShippedLine(
  lineId: string,
  userId: string,
): Promise<Ii1ShippedLine> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  const now = new Date().toISOString();

  const { data, error } = await admin
    .from("esi_ii1_lines")
    .update({ archived_at: now, updated_at: now })
    .eq("id", lineId)
    .eq("user_id", userId)
    .select(
      "id, user_id, body, expiry_mode, expires_at, archived_at, visibility, created_at, updated_at",
    )
    .maybeSingle();

  if (error) {
    if (missing(error.message)) throw new Error("Lines tables not migrated yet");
    throw new Error(error.message);
  }
  if (!data) throw new Error("Line not found");
  return mapRow(data as DbRow);
}

export async function listShippedLinesForUser(opts: {
  userId: string;
  viewerUserId?: string | null;
  includeInactive?: boolean;
  limit?: number;
}): Promise<Ii1ShippedLine[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const limit = Math.min(100, Math.max(1, opts.limit ?? 40));
  const isOwner = Boolean(opts.viewerUserId && opts.viewerUserId === opts.userId);

  const { data, error } = await admin
    .from("esi_ii1_lines")
    .select(
      "id, user_id, body, expiry_mode, expires_at, archived_at, visibility, created_at, updated_at",
    )
    .eq("user_id", opts.userId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    if (missing(error.message)) return [];
    throw new Error(error.message);
  }

  const now = new Date();
  let rows = (data ?? []).map((r) => mapRow(r as DbRow, now));

  if (!opts.includeInactive || !isOwner) {
    rows = rows.filter((r) => r.active);
  }

  if (!isOwner) {
    let follows = false;
    if (opts.viewerUserId) {
      const edge = await getViewerEdgeState(opts.viewerUserId, opts.userId);
      follows = Boolean(edge?.following);
    }
    rows = rows.filter((r) => {
      if (r.visibility === "public") return true;
      if (r.visibility === "followers") return follows;
      return false;
    });
  }

  const profile = await getProfileByUserId(opts.userId);
  for (const line of rows) {
    line.authorHandle = profile?.handle ?? undefined;
    line.authorDisplayName = profile?.display_name ?? undefined;
    line.authorAvatarUrl = profile?.avatar_url ?? undefined;
  }

  return rows;
}

export async function listShippedLinesByHandle(opts: {
  handle: string;
  viewerUserId?: string | null;
  includeInactive?: boolean;
  limit?: number;
}): Promise<{ lines: Ii1ShippedLine[]; profileUserId: string }> {
  const profile = await getProfileByHandle(opts.handle);
  if (!profile) throw new Error("Profile not found");
  const lines = await listShippedLinesForUser({
    userId: profile.user_id,
    viewerUserId: opts.viewerUserId,
    includeInactive: opts.includeInactive,
    limit: opts.limit,
  });
  return { lines, profileUserId: profile.user_id };
}

/**
 * Public Line feed: active shipped Lines the viewer may see
 * (own + public + followers-only from accounts they follow). Chronological.
 * Never mixed into the Explore photo/process feed.
 */
export async function listVisibleLineFeed(
  viewerUserId: string,
  limit = 60,
): Promise<Ii1ShippedLine[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const cap = Math.min(100, Math.max(1, limit));

  const { data: edges, error: edgeErr } = await admin
    .from("esi_social_edges")
    .select("to_user_id")
    .eq("from_user_id", viewerUserId)
    .eq("edge_type", "following")
    .limit(200);

  if (edgeErr) {
    if (missing(edgeErr.message)) return [];
    throw new Error(edgeErr.message);
  }

  const following = new Set((edges ?? []).map((e) => String(e.to_user_id)));

  const { data, error } = await admin
    .from("esi_ii1_lines")
    .select(
      "id, user_id, body, expiry_mode, expires_at, archived_at, visibility, created_at, updated_at",
    )
    .is("archived_at", null)
    .order("created_at", { ascending: false })
    .limit(Math.min(240, cap * 4));

  if (error) {
    if (missing(error.message)) return [];
    throw new Error(error.message);
  }

  const now = new Date();
  const authorIds = new Set<string>();
  const visibleRows: Ii1ShippedLine[] = [];

  for (const row of data ?? []) {
    const mapped = mapRow(row as DbRow, now);
    if (!mapped.active) continue;
    const isOwn = mapped.userId === viewerUserId;
    if (!isOwn) {
      if (mapped.visibility === "followers" && !following.has(mapped.userId)) continue;
      if (mapped.visibility !== "public" && mapped.visibility !== "followers") continue;
    }
    visibleRows.push(mapped);
    authorIds.add(mapped.userId);
  }

  const profiles = await Promise.all(
    [...authorIds].map(async (id) => {
      const p = await getProfileByUserId(id);
      return [id, p] as const;
    }),
  );
  const profileById = new Map(profiles);

  const out: Ii1ShippedLine[] = [];
  for (const line of visibleRows) {
    const profile = profileById.get(line.userId);
    const isOwn = line.userId === viewerUserId;
    if (!isOwn && (!profile?.onboarding_complete || !profile.handle)) continue;
    line.authorHandle = profile?.handle ?? undefined;
    line.authorDisplayName = profile?.display_name ?? undefined;
    line.authorAvatarUrl = profile?.avatar_url ?? undefined;
    out.push(line);
    if (out.length >= cap) break;
  }
  return out;
}

/** Friends' active Lines for Line public feed status chips (IG Notes style). */
export async function listFriendsActiveLines(
  viewerUserId: string,
  limit = 24,
): Promise<Ii1ShippedLine[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data: edges, error: edgeErr } = await admin
    .from("esi_social_edges")
    .select("to_user_id")
    .eq("from_user_id", viewerUserId)
    .eq("edge_type", "following")
    .order("created_at", { ascending: false })
    .limit(80);

  if (edgeErr) {
    if (missing(edgeErr.message)) return [];
    throw new Error(edgeErr.message);
  }

  const peerIds = (edges ?? []).map((e) => String(e.to_user_id));
  if (peerIds.length === 0) return [];

  const { data, error } = await admin
    .from("esi_ii1_lines")
    .select(
      "id, user_id, body, expiry_mode, expires_at, archived_at, visibility, created_at, updated_at",
    )
    .in("user_id", peerIds)
    .is("archived_at", null)
    .order("created_at", { ascending: false })
    .limit(120);

  if (error) {
    if (missing(error.message)) return [];
    throw new Error(error.message);
  }

  const now = new Date();
  const profileById = new Map(
    await Promise.all(
      peerIds.map(async (id) => {
        const p = await getProfileByUserId(id);
        return [id, p] as const;
      }),
    ),
  );

  const active: Ii1ShippedLine[] = [];
  const seenUser = new Set<string>();
  for (const row of data ?? []) {
    const mapped = mapRow(row as DbRow, now);
    if (!mapped.active) continue;
    if (seenUser.has(mapped.userId)) continue;
    seenUser.add(mapped.userId);
    const profile = profileById.get(mapped.userId);
    mapped.authorHandle = profile?.handle ?? undefined;
    mapped.authorDisplayName = profile?.display_name ?? undefined;
    mapped.authorAvatarUrl = profile?.avatar_url ?? undefined;
    active.push(mapped);
    if (active.length >= limit) break;
  }
  return active;
}
