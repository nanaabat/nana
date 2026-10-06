import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  getProfileByHandle,
  getProfileByUserId,
  getProfilesByUserIds,
} from "@/lib/db/profiles";
import { getViewerEdgeState } from "@/lib/db/social-edges";
import { usersHaveTimeMachineMark } from "@/lib/billing/time-machine-mark";
import { vaultProjectIdFromLineBody } from "@/lib/ii1/line-work-ref";
import {
  assertLineBody,
  computeLineExpiresAt,
  isLineActive,
  isIi1LineExpiryMode,
  isIi1LineVisibility,
  type Ii1LineExpiryMode,
  type Ii1LineVisibility,
} from "@/lib/ii1/shipped-lines";
import { canAuthorAddOn } from "@/lib/ii1/line-addon";

/** True only when the esi_ii1_lines table itself is missing (not a missing column). */
function missingLinesTable(message: string): boolean {
  const msg = String(message || "");
  // Column-missing errors often include the table name + "does not exist"; do not
  // mislabel those as "tables not migrated" when the table is already live.
  if (/\bcolumn\b/i.test(msg)) return false;
  return (
    /could not find the table ['"]?public\.esi_ii1_lines/i.test(msg) ||
    (/relation ["']?(?:public\.)?esi_ii1_lines["']? does not exist/i.test(msg) &&
      !/\bcolumn\b/i.test(msg)) ||
    (/esi_ii1_lines/i.test(msg) && /schema cache/i.test(msg) && !/\bcolumn\b/i.test(msg))
  );
}

function missingLineColumn(message: string): boolean {
  return /reply_to_line_id|root_line_id|fork_from_line_id|quote_to_line_id|view_count|\bcolumn\b/i.test(
    String(message || ""),
  );
}

export type Ii1ShippedLine = {
  id: string;
  userId: string;
  body: string;
  expiryMode: Ii1LineExpiryMode;
  expiresAt: string | null;
  archivedAt: string | null;
  visibility: Ii1LineVisibility;
  replyToLineId: string | null;
  rootLineId: string | null;
  forkFromLineId: string | null;
  quoteToLineId: string | null;
  createdAt: string;
  updatedAt: string;
  active: boolean;
  authorHandle?: string;
  authorDisplayName?: string;
  authorAvatarUrl?: string;
  /** Paid / beta Time Machine tick next to the author name. */
  authorTimeMachineMark?: boolean;
  replyCount?: number;
  loves?: number;
  omg?: number;
  reposts?: number;
  views?: number;
  lovedByMe?: boolean;
  omgByMe?: boolean;
  repostedByMe?: boolean;
  quotedLine?: Ii1ShippedLine | null;
};

type DbRow = {
  id: string;
  user_id: string;
  body: string;
  expiry_mode: string;
  expires_at: string | null;
  archived_at: string | null;
  visibility: string;
  reply_to_line_id?: string | null;
  root_line_id?: string | null;
  fork_from_line_id?: string | null;
  quote_to_line_id?: string | null;
  view_count?: number | null;
  created_at: string;
  updated_at: string;
};

const LINE_SELECT =
  "id, user_id, body, expiry_mode, expires_at, archived_at, visibility, reply_to_line_id, root_line_id, fork_from_line_id, quote_to_line_id, view_count, created_at, updated_at";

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
    replyToLineId: row.reply_to_line_id ? String(row.reply_to_line_id) : null,
    rootLineId: row.root_line_id ? String(row.root_line_id) : null,
    forkFromLineId: row.fork_from_line_id ? String(row.fork_from_line_id) : null,
    quoteToLineId: row.quote_to_line_id ? String(row.quote_to_line_id) : null,
    views: row.view_count != null ? Number(row.view_count) : 0,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    active: false,
  };
  mapped.active = isLineActive(mapped, now);
  return mapped;
}

async function attachAuthors(lines: Ii1ShippedLine[]): Promise<void> {
  const authorIds = [...new Set(lines.map((l) => l.userId))];
  const [profileById, marks] = await Promise.all([
    getProfilesByUserIds(authorIds),
    usersHaveTimeMachineMark(authorIds),
  ]);
  for (const line of lines) {
    const profile = profileById.get(line.userId);
    line.authorHandle = profile?.handle ?? undefined;
    line.authorDisplayName = profile?.display_name ?? undefined;
    line.authorAvatarUrl = profile?.avatar_url ?? undefined;
    line.authorTimeMachineMark = marks.get(line.userId) === true;
  }
}

export async function attachLineEngagementAndQuotes(
  lines: Ii1ShippedLine[],
  viewerUserId: string | null,
): Promise<void> {
  if (lines.length === 0) return;
  const { getLineEngagementForViewer } = await import("@/lib/db/ii1-line-engagement");
  const engagement = await getLineEngagementForViewer(
    lines.map((l) => l.id),
    viewerUserId,
  );
  const quoteIds = [
    ...new Set(lines.map((l) => l.quoteToLineId).filter((id): id is string => Boolean(id))),
  ];
  const quotedById = new Map<string, Ii1ShippedLine>();
  if (quoteIds.length > 0) {
    await Promise.all(
      quoteIds.map(async (id) => {
        const q = await getShippedLineById(id);
        if (q) {
          await attachAuthors([q]);
          quotedById.set(id, q);
        }
      }),
    );
  }
  for (const line of lines) {
    const e = engagement.get(line.id);
    if (e) {
      line.loves = e.loves;
      line.omg = e.omg;
      line.reposts = e.reposts;
      line.views = e.views;
      line.lovedByMe = e.lovedByMe;
      line.omgByMe = e.omgByMe;
      line.repostedByMe = e.repostedByMe;
    }
    if (line.quoteToLineId) {
      line.quotedLine = quotedById.get(line.quoteToLineId) ?? null;
    }
  }
}

function lineVisibleToViewer(
  line: Ii1ShippedLine,
  viewerUserId: string | null | undefined,
  following: Set<string>,
  memberVaultIds?: Set<string>,
): boolean {
  const isOwn = Boolean(viewerUserId && line.userId === viewerUserId);
  if (isOwn) return true;
  if (!line.active) return false;
  if (line.visibility === "public") return true;
  if (line.visibility === "followers" && viewerUserId && following.has(line.userId)) return true;
  if (line.visibility === "vault") {
    if (!viewerUserId || !memberVaultIds?.size) return false;
    const vaultId = vaultProjectIdFromLineBody(line.body);
    return Boolean(vaultId && memberVaultIds.has(vaultId));
  }
  return false;
}

async function memberVaultIdsForViewer(viewerUserId: string | null | undefined): Promise<Set<string>> {
  if (!viewerUserId) return new Set();
  const { listMemberVaultProjectIds } = await import("@/lib/projects/vault-chain-seal");
  return listMemberVaultProjectIds(viewerUserId);
}

export async function getShippedLineById(lineId: string): Promise<Ii1ShippedLine | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("esi_ii1_lines")
    .select(LINE_SELECT)
    .eq("id", lineId)
    .maybeSingle();
  if (error) {
    if (missingLinesTable(error.message)) return null;
    throw new Error(error.message);
  }
  if (!data) return null;
  const line = mapRow(data as DbRow);
  await attachAuthors([line]);
  return line;
}

export async function getVisibleShippedLineForViewer(
  lineId: string,
  viewerUserId: string,
): Promise<Ii1ShippedLine | null> {
  const line = await getShippedLineById(lineId);
  if (!line) return null;
  const following = new Set<string>();
  const edge = await getViewerEdgeState(viewerUserId, line.userId);
  if (edge?.following) following.add(line.userId);
  const vaultIds = await memberVaultIdsForViewer(viewerUserId);
  if (!lineVisibleToViewer(line, viewerUserId, following, vaultIds)) return null;
  return line;
}

export async function createShippedLine(opts: {
  userId: string;
  body: string;
  expiryMode?: Ii1LineExpiryMode;
  visibility?: Ii1LineVisibility;
  replyToLineId?: string | null;
  /** Author-only immutable tip; same chain link as reply, ownership enforced. */
  addOnToLineId?: string | null;
  forkFromLineId?: string | null;
  quoteToLineId?: string | null;
}): Promise<Ii1ShippedLine> {
  const body = assertLineBody(opts.body);
  const createdAt = new Date();
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  let expiryMode = opts.expiryMode ?? "24h";
  let expiresAt = computeLineExpiresAt(expiryMode, createdAt);
  let visibility = opts.visibility ?? "public";
  let replyToLineId: string | null = null;
  let rootLineId: string | null = null;
  let forkFromLineId: string | null = null;

  if ((opts.replyToLineId || opts.addOnToLineId) && opts.forkFromLineId) {
    throw new Error("Cannot seal and fork in one Line");
  }

  const addOnToLineId = opts.addOnToLineId ? String(opts.addOnToLineId).trim() : "";
  const replyTargetId =
    addOnToLineId || (opts.replyToLineId ? String(opts.replyToLineId).trim() : "");
  if (addOnToLineId && opts.replyToLineId && addOnToLineId !== String(opts.replyToLineId).trim()) {
    throw new Error("Cannot mix Add on and Seal targets");
  }

  if (replyTargetId) {
    const parent = await getShippedLineById(replyTargetId);
    if (!parent) throw new Error("Line not found");
    if (!isLineActive(parent, createdAt)) throw new Error("That Line is no longer active");
    if (addOnToLineId && !canAuthorAddOn(parent, opts.userId)) {
      throw new Error("Only the author can add on to this Line");
    }
    const rootId = parent.rootLineId ?? parent.id;
    const root = rootId === parent.id ? parent : await getShippedLineById(rootId);
    if (!root || !isLineActive(root, createdAt)) throw new Error("That chain is no longer active");
    if (addOnToLineId && root.userId !== opts.userId) {
      throw new Error("Only the author can add on to this Line");
    }
    replyToLineId = parent.id;
    rootLineId = rootId;
    expiryMode = root.expiryMode;
    expiresAt = root.expiresAt;
    visibility = root.visibility;
  } else if (opts.forkFromLineId) {
    const source = await getShippedLineById(opts.forkFromLineId);
    if (!source) throw new Error("Line not found");
    if (!isLineActive(source, createdAt)) throw new Error("That Line is no longer active");
    forkFromLineId = source.id;
  } else if (opts.quoteToLineId) {
    const quoted = await getShippedLineById(opts.quoteToLineId);
    if (!quoted) throw new Error("Line not found");
    if (!isLineActive(quoted, createdAt)) throw new Error("That Line is no longer active");
  }

  const { data, error } = await admin
    .from("esi_ii1_lines")
    .insert({
      user_id: opts.userId,
      body,
      expiry_mode: expiryMode,
      expires_at: expiresAt,
      visibility,
      reply_to_line_id: replyToLineId,
      root_line_id: rootLineId,
      fork_from_line_id: forkFromLineId,
      quote_to_line_id: opts.quoteToLineId ?? null,
      created_at: createdAt.toISOString(),
      updated_at: createdAt.toISOString(),
    })
    .select(LINE_SELECT)
    .single();

  if (error) {
    if (missingLinesTable(error.message)) throw new Error("Lines tables not migrated yet");
    if (missingLineColumn(error.message)) {
      throw new Error("Line replies not migrated yet");
    }
    throw new Error(error.message);
  }
  const line = mapRow(data as DbRow, createdAt);
  await attachAuthors([line]);
  const { recordSeatMemory } = await import("@/lib/db/seat-memory");
  void recordSeatMemory({
    userId: opts.userId,
    surface: "ii1",
    action: replyToLineId ? "reply" : "post",
    projectId: line.id,
  }).catch(() => undefined);
  return line;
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
    .select(LINE_SELECT)
    .maybeSingle();

  if (error) {
    if (missingLinesTable(error.message)) throw new Error("Lines tables not migrated yet");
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
    .select(LINE_SELECT)
    .eq("user_id", opts.userId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    if (missingLinesTable(error.message)) return [];
    throw new Error(error.message);
  }

  const now = new Date();
  let rows = (data ?? []).map((r) => mapRow(r as DbRow, now));

  if (!opts.includeInactive || !isOwner) {
    rows = rows.filter((r) => r.active);
  }

  if (!isOwner) {
    const following = new Set<string>();
    if (opts.viewerUserId) {
      const edge = await getViewerEdgeState(opts.viewerUserId, opts.userId);
      if (edge?.following) following.add(opts.userId);
    }
    const vaultIds = await memberVaultIdsForViewer(opts.viewerUserId);
    rows = rows.filter((r) => lineVisibleToViewer(r, opts.viewerUserId, following, vaultIds));
  }

  const profile = await getProfileByUserId(opts.userId);
  const marks = await usersHaveTimeMachineMark([opts.userId]);
  const hasMark = marks.get(opts.userId) === true;
  for (const line of rows) {
    line.authorHandle = profile?.handle ?? undefined;
    line.authorDisplayName = profile?.display_name ?? undefined;
    line.authorAvatarUrl = profile?.avatar_url ?? undefined;
    line.authorTimeMachineMark = hasMark;
  }

  return rows;
}

export async function countActiveLineReplies(rootLineId: string): Promise<number> {
  const counts = await countActiveLineRepliesBatched([rootLineId]);
  return counts.get(rootLineId) ?? 0;
}

/** One query for seal counts across a Ladder page (avoids pool exhaustion). */
export async function countActiveLineRepliesBatched(
  rootLineIds: string[],
): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const ids = [...new Set(rootLineIds.map((id) => String(id || "").trim()).filter(Boolean))];
  for (const id of ids) out.set(id, 0);
  if (ids.length === 0) return out;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return out;

  const chunkSize = 60;
  const now = new Date();
  for (let i = 0; i < ids.length; i += chunkSize) {
    const chunk = ids.slice(i, i + chunkSize);
    const { data, error } = await admin
      .from("esi_ii1_lines")
      .select(LINE_SELECT)
      .in("root_line_id", chunk)
      .is("archived_at", null);
    if (error) {
      if (missingLinesTable(error.message)) return out;
      throw new Error(error.message);
    }
    for (const row of data ?? []) {
      const mapped = mapRow(row as DbRow, now);
      if (!mapped.active) continue;
      const rootId = mapped.rootLineId;
      if (!rootId || !out.has(rootId)) continue;
      out.set(rootId, (out.get(rootId) ?? 0) + 1);
    }
  }
  return out;
}

export async function listLineChain(opts: {
  lineId: string;
  viewerUserId: string;
  limit?: number;
}): Promise<{ root: Ii1ShippedLine; replies: Ii1ShippedLine[] } | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const target = await getShippedLineById(opts.lineId);
  if (!target) return null;

  const rootId = target.rootLineId ?? target.id;
  const root = rootId === target.id ? target : await getShippedLineById(rootId);
  if (!root) return null;

  const { data: edges } = await admin
    .from("esi_social_edges")
    .select("to_user_id")
    .eq("from_user_id", opts.viewerUserId)
    .eq("edge_type", "following")
    .limit(200);
  const following = new Set((edges ?? []).map((e) => String(e.to_user_id)));
  const vaultIds = await memberVaultIdsForViewer(opts.viewerUserId);

  if (!lineVisibleToViewer(root, opts.viewerUserId, following, vaultIds)) return null;

  const cap = Math.min(80, Math.max(1, opts.limit ?? 40));
  const { data, error } = await admin
    .from("esi_ii1_lines")
    .select(LINE_SELECT)
    .eq("root_line_id", rootId)
    .is("archived_at", null)
    .order("created_at", { ascending: true })
    .limit(cap);

  if (error) {
    if (missingLinesTable(error.message)) return { root, replies: [] };
    throw new Error(error.message);
  }

  const now = new Date();
  let replies = (data ?? []).map((r) => mapRow(r as DbRow, now)).filter((r) => r.active);
  replies = replies.filter((r) => lineVisibleToViewer(r, opts.viewerUserId, following, vaultIds));

  await attachAuthors([root, ...replies]);
  root.replyCount = replies.length;
  return { root, replies };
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
 * Line feed: active shipped Lines the viewer may see
 * (own + public + followers-only from accounts they follow + vault-member Seals).
 * Chronological. Never mixed into the Explore photo/process feed.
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
    if (/does not exist|schema cache|relation/i.test(edgeErr.message)) return [];
    throw new Error(edgeErr.message);
  }

  const following = new Set((edges ?? []).map((e) => String(e.to_user_id)));
  const vaultIds = await memberVaultIdsForViewer(viewerUserId);

  const { data, error } = await admin
    .from("esi_ii1_lines")
    .select(LINE_SELECT)
    .is("archived_at", null)
    .is("reply_to_line_id", null)
    .order("created_at", { ascending: false })
    .limit(Math.min(240, cap * 4));

  if (error) {
    if (missingLinesTable(error.message)) return [];
    throw new Error(error.message);
  }

  const now = new Date();
  const visibleRows: Ii1ShippedLine[] = [];

  for (const row of data ?? []) {
    const mapped = mapRow(row as DbRow, now);
    if (!mapped.active) continue;
    if (!lineVisibleToViewer(mapped, viewerUserId, following, vaultIds)) continue;
    visibleRows.push(mapped);
  }

  const profileById = await getProfilesByUserIds(visibleRows.map((l) => l.userId));
  const marks = await usersHaveTimeMachineMark(visibleRows.map((l) => l.userId));

  const out: Ii1ShippedLine[] = [];
  for (const line of visibleRows) {
    const profile = profileById.get(line.userId);
    const isOwn = line.userId === viewerUserId;
    if (!isOwn && (!profile?.onboarding_complete || !profile.handle)) continue;
    line.authorHandle = profile?.handle ?? undefined;
    line.authorDisplayName = profile?.display_name ?? undefined;
    line.authorAvatarUrl = profile?.avatar_url ?? undefined;
    line.authorTimeMachineMark = marks.get(line.userId) === true;
    out.push(line);
    if (out.length >= cap) break;
  }

  const replyCounts = await countActiveLineRepliesBatched(out.map((l) => l.id));
  for (const line of out) {
    line.replyCount = replyCounts.get(line.id) ?? 0;
  }

  await attachLineEngagementAndQuotes(out, viewerUserId);

  return out;
}

/**
 * Worlds: public-ish Ladder rows ranked by engagement heat (text time machine).
 * Reuses the visibility rules of the main feed, then sorts by heat.
 */
export async function listWorldsTrendingLines(
  viewerUserId: string,
  limit = 48,
): Promise<Ii1ShippedLine[]> {
  const pool = await listVisibleLineFeed(viewerUserId, Math.min(100, Math.max(limit * 2, 40)));
  const { sortLinesByWorldHeat } = await import("@/lib/ii1/line-worlds");
  return sortLinesByWorldHeat(pool).slice(0, Math.min(100, Math.max(1, limit)));
}

/** Lines the viewer has reposted (engagement edge), newest first. */
export async function listLinesRepostedByUser(
  userId: string,
  limit = 40,
): Promise<Ii1ShippedLine[]> {
  const { listRepostedLineIdsForUser } = await import("@/lib/db/ii1-line-engagement");
  const ids = await listRepostedLineIdsForUser(userId, limit);
  if (ids.length === 0) return [];

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data, error } = await admin.from("esi_ii1_lines").select(LINE_SELECT).in("id", ids);
  if (error) {
    if (missingLinesTable(error.message)) return [];
    throw new Error(error.message);
  }

  const now = new Date();
  const byId = new Map(
    (data ?? []).map((row) => {
      const mapped = mapRow(row as DbRow, now);
      return [mapped.id, mapped] as const;
    }),
  );
  const ordered = ids.map((id) => byId.get(id)).filter((l): l is Ii1ShippedLine => Boolean(l));
  const active = ordered.filter((l) => l.active);

  await attachAuthors(active);
  await attachLineEngagementAndQuotes(active, userId);
  for (const line of active) {
    line.repostedByMe = true;
  }
  return active;
}

/** Friends' active Lines for Line public feed status chips (IG Notes style). */
export async function listFriendsActiveLines(
  viewerUserId: string,
  limit = 24,
  opts?: { since?: string | null; chronological?: boolean },
): Promise<Ii1ShippedLine[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const chronological = Boolean(opts?.chronological || opts?.since);
  const cap = Math.min(chronological ? 48 : 24, Math.max(1, limit));

  const { data: edges, error: edgeErr } = await admin
    .from("esi_social_edges")
    .select("to_user_id")
    .eq("from_user_id", viewerUserId)
    .eq("edge_type", "following")
    .order("created_at", { ascending: false })
    .limit(80);

  if (edgeErr) {
    if (/does not exist|schema cache|relation/i.test(edgeErr.message)) return [];
    throw new Error(edgeErr.message);
  }

  const peerIds = (edges ?? []).map((e) => String(e.to_user_id));
  if (peerIds.length === 0) return [];
  const following = new Set(peerIds);
  const vaultIds = await memberVaultIdsForViewer(viewerUserId);

  const { data, error } = await admin
    .from("esi_ii1_lines")
    .select(LINE_SELECT)
    .in("user_id", peerIds)
    .is("archived_at", null)
    .is("reply_to_line_id", null)
    .order("created_at", { ascending: false })
    .limit(chronological ? 160 : 120);

  if (error) {
    if (missingLinesTable(error.message)) return [];
    throw new Error(error.message);
  }

  const now = new Date();
  const sinceAt = opts?.since ? Date.parse(opts.since) : NaN;
  const profileById = await getProfilesByUserIds(peerIds);
  const marks = await usersHaveTimeMachineMark(peerIds);

  const active: Ii1ShippedLine[] = [];
  const seenUser = new Set<string>();
  for (const row of data ?? []) {
    const mapped = mapRow(row as DbRow, now);
    if (!mapped.active) continue;
    if (!lineVisibleToViewer(mapped, viewerUserId, following, vaultIds)) continue;
    if (!Number.isNaN(sinceAt)) {
      const t = Date.parse(mapped.createdAt || "");
      if (!Number.isNaN(t) && t <= sinceAt) continue;
    }
    if (!chronological) {
      if (seenUser.has(mapped.userId)) continue;
      seenUser.add(mapped.userId);
    }
    const profile = profileById.get(mapped.userId);
    mapped.authorHandle = profile?.handle ?? undefined;
    mapped.authorDisplayName = profile?.display_name ?? undefined;
    mapped.authorAvatarUrl = profile?.avatar_url ?? undefined;
    mapped.authorTimeMachineMark = marks.get(mapped.userId) === true;
    active.push(mapped);
    if (active.length >= cap) break;
  }
  return active;
}

export async function searchPublicLinesForExplore(opts: {
  query: string;
  viewerUserId?: string | null;
  limit?: number;
  offset?: number;
}): Promise<Ii1ShippedLine[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const raw = opts.query.trim();
  if (!raw) return [];
  const cap = Math.min(40, Math.max(1, opts.limit ?? 20));
  const offset = Math.max(0, opts.offset ?? 0);
  const safe = raw.replace(/[%_,]/g, "").slice(0, 80);
  if (!safe) return [];

  const following = new Set<string>();
  if (opts.viewerUserId) {
    try {
      const { data: edges } = await admin
        .from("esi_social_edges")
        .select("to_user_id")
        .eq("from_user_id", opts.viewerUserId)
        .eq("edge_type", "following")
        .limit(200);
      for (const edge of edges ?? []) following.add(String(edge.to_user_id));
    } catch {
      /* unmigrated */
    }
  }

  const { data, error } = await admin
    .from("esi_ii1_lines")
    .select(LINE_SELECT)
    .is("archived_at", null)
    .ilike("body", `%${safe}%`)
    .order("created_at", { ascending: false })
    .range(offset, offset + cap - 1);

  if (error) {
    if (missingLinesTable(error.message)) return [];
    throw new Error(error.message);
  }

  const now = new Date();
  const rows = (data ?? []).map((row) => mapRow(row as DbRow, now));
  const visible = rows.filter((line) => lineVisibleToViewer(line, opts.viewerUserId ?? null, following));
  await attachAuthors(visible);
  return visible.filter((line) => line.authorHandle);
}
