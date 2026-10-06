import { decryptDmBody, decryptDmBodyForPreview, encryptDmBody } from "@/lib/chat/dm-crypto";
import { sanitizeChatMessageBody } from "@/lib/chat/message-security";
import {
  listReactionsForMessages,
  type DmReactionSummary,
} from "@/lib/db/esi-dm-reactions";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { getProfileByHandle, getProfileByUserId } from "@/lib/db/profiles";
import type { ChainMemberStatus } from "@/lib/projects/line-inbox";

function missing(message: string): boolean {
  return /esi_dm_threads|esi_dm_messages|does not exist|relation/i.test(message);
}

function statusColumnsMissing(message: string): boolean {
  return /a_status|b_status|initiated_by|schema cache|column/i.test(message);
}

function asMemberStatus(value: unknown): ChainMemberStatus {
  const raw = String(value || "").trim();
  if (raw === "pending" || raw === "hidden") return raw;
  return "accepted";
}

function orderedPair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

export type EsiDmThreadSummary = {
  id: string;
  peerUserId: string;
  peerHandle: string;
  peerDisplayName: string;
  peerAvatarUrl?: string;
  updatedAt: string;
  lastBody?: string;
  lastAt?: string;
  /** Sender of the latest message (for unread: own tip stays read). */
  lastSenderId?: string;
  memberStatus: ChainMemberStatus;
  isCreator: boolean;
};

export type EsiDmMessage = {
  id: string;
  threadId: string;
  senderId: string;
  body: string;
  createdAt: string;
  reactions?: DmReactionSummary[];
};

type DmThreadListRow = {
  id: unknown;
  user_a: unknown;
  user_b: unknown;
  updated_at: unknown;
  initiated_by?: unknown;
  a_status?: unknown;
  b_status?: unknown;
};

export async function listDmThreadsForUser(userId: string): Promise<EsiDmThreadSummary[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const primary = await admin
    .from("esi_dm_threads")
    .select("id, user_a, user_b, updated_at, initiated_by, a_status, b_status")
    .or(`user_a.eq.${userId},user_b.eq.${userId}`)
    .order("updated_at", { ascending: false })
    .limit(80);
  let rawData: DmThreadListRow[] | null = (primary.data as DmThreadListRow[] | null) ?? null;
  let error = primary.error;

  if (error && statusColumnsMissing(error.message)) {
    const fallback = await admin
      .from("esi_dm_threads")
      .select("id, user_a, user_b, updated_at")
      .or(`user_a.eq.${userId},user_b.eq.${userId}`)
      .order("updated_at", { ascending: false })
      .limit(80);
    rawData = fallback.data as unknown as typeof rawData;
    error = fallback.error;
  }

  if (error) {
    if (missing(error.message)) return [];
    throw new Error(error.message);
  }

  const threads: DmThreadListRow[] = rawData ?? [];
  const peerIds = threads.map((t) => (String(t.user_a) === userId ? String(t.user_b) : String(t.user_a)));
  const peerProfiles = await Promise.all(peerIds.map((id) => getProfileByUserId(id)));

  const summaries: EsiDmThreadSummary[] = [];
  for (let i = 0; i < threads.length; i++) {
    const t = threads[i]!;
    const peer = peerProfiles[i];
    if (!peer?.handle) continue;

    const { data: lastRows } = await admin
      .from("esi_dm_messages")
      .select("body, created_at, sender_id")
      .eq("thread_id", t.id)
      .order("created_at", { ascending: false })
      .limit(1);

    const last = lastRows?.[0];
    const isA = String(t.user_a) === userId;
    const memberStatus = asMemberStatus(isA ? t.a_status : t.b_status);
    const initiatedBy = t.initiated_by != null ? String(t.initiated_by) : "";
    summaries.push({
      id: String(t.id),
      peerUserId: peer.user_id,
      peerHandle: peer.handle,
      peerDisplayName: peer.display_name,
      peerAvatarUrl: peer.avatar_url ?? undefined,
      updatedAt: String(t.updated_at),
      lastBody: last ? decryptDmBodyForPreview(String(last.body)) : undefined,
      lastAt: last ? String(last.created_at) : undefined,
      lastSenderId: last?.sender_id != null ? String(last.sender_id) : undefined,
      memberStatus,
      isCreator: Boolean(initiatedBy && initiatedBy === userId),
    });
  }
  return summaries;
}

export async function getOrCreateDmThreadByHandle(
  viewerUserId: string,
  peerHandle: string,
): Promise<{ threadId: string; peerUserId: string }> {
  const peer = await getProfileByHandle(peerHandle);
  if (!peer) throw new Error("Profile not found");
  if (peer.user_id === viewerUserId) throw new Error("Cannot message yourself");

  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const [userA, userB] = orderedPair(viewerUserId, peer.user_id);

  const { data: existing, error: findErr } = await admin
    .from("esi_dm_threads")
    .select("id")
    .eq("user_a", userA)
    .eq("user_b", userB)
    .maybeSingle();

  if (findErr && !missing(findErr.message)) throw new Error(findErr.message);
  if (existing?.id) {
    return { threadId: String(existing.id), peerUserId: peer.user_id };
  }

  const aStatus = userA === viewerUserId ? "accepted" : "pending";
  const bStatus = userB === viewerUserId ? "accepted" : "pending";
  const { data: created, error } = await admin
    .from("esi_dm_threads")
    .insert({
      user_a: userA,
      user_b: userB,
      initiated_by: viewerUserId,
      a_status: aStatus,
      b_status: bStatus,
    })
    .select("id")
    .single();

  if (error && statusColumnsMissing(error.message)) {
    const fallback = await admin
      .from("esi_dm_threads")
      .insert({ user_a: userA, user_b: userB })
      .select("id")
      .single();
    if (fallback.data?.id) {
      return { threadId: String(fallback.data.id), peerUserId: peer.user_id };
    }
    if (fallback.error && /duplicate|unique/i.test(fallback.error.message)) {
      const { data: again } = await admin
        .from("esi_dm_threads")
        .select("id")
        .eq("user_a", userA)
        .eq("user_b", userB)
        .maybeSingle();
      if (again?.id) return { threadId: String(again.id), peerUserId: peer.user_id };
    }
    if (fallback.error) {
      if (missing(fallback.error.message)) throw new Error("Messaging tables not migrated yet");
      throw new Error(fallback.error.message);
    }
  }

  if (error) {
    // Race: unique violation → re-read
    if (/duplicate|unique/i.test(error.message)) {
      const { data: again } = await admin
        .from("esi_dm_threads")
        .select("id")
        .eq("user_a", userA)
        .eq("user_b", userB)
        .maybeSingle();
      if (again?.id) return { threadId: String(again.id), peerUserId: peer.user_id };
    }
    if (missing(error.message)) throw new Error("Messaging tables not migrated yet");
    throw new Error(error.message);
  }

  return { threadId: String(created.id), peerUserId: peer.user_id };
}

async function assertThreadParticipant(threadId: string, userId: string): Promise<boolean> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return false;
  const { data, error } = await admin
    .from("esi_dm_threads")
    .select("id, user_a, user_b")
    .eq("id", threadId)
    .maybeSingle();
  if (error || !data) return false;
  return String(data.user_a) === userId || String(data.user_b) === userId;
}

export async function listDmMessages(
  threadId: string,
  viewerUserId: string,
  limit = 100,
): Promise<EsiDmMessage[]> {
  if (!(await assertThreadParticipant(threadId, viewerUserId))) {
    throw new Error("Forbidden");
  }
  const access = await getDmThreadParticipantStatus(threadId, viewerUserId);
  if (!access) throw new Error("Forbidden");
  if (access.memberStatus === "hidden") {
    throw new Error("Forbidden");
  }
  // Pending recipients see request preview only (no full history leak).
  const requestOnly = access.memberStatus === "pending" && !access.isCreator;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data, error } = await admin
    .from("esi_dm_messages")
    .select("id, thread_id, sender_id, body, created_at")
    .eq("thread_id", threadId)
    .order("created_at", { ascending: true })
    .limit(requestOnly ? 1 : Math.min(200, Math.max(1, limit)));

  if (error) {
    if (missing(error.message)) return [];
    throw new Error(error.message);
  }

  const messages = (data ?? []).map((row) => ({
    id: String(row.id),
    threadId: String(row.thread_id),
    senderId: String(row.sender_id),
    body: decryptDmBody(String(row.body)),
    createdAt: String(row.created_at),
  }));

  if (requestOnly) {
    return messages.map((m) => ({ ...m, reactions: [] }));
  }

  try {
    const reactionMap = await listReactionsForMessages(
      messages.map((m) => m.id),
      viewerUserId,
    );
    return messages.map((m) => ({
      ...m,
      reactions: reactionMap.get(m.id) ?? [],
    }));
  } catch {
    return messages.map((m) => ({ ...m, reactions: [] }));
  }
}

export async function sendDmMessage(opts: {
  threadId: string;
  senderId: string;
  body: string;
  replyToMessageId?: string | null;
}): Promise<EsiDmMessage> {
  if (!(await assertThreadParticipant(opts.threadId, opts.senderId))) {
    throw new Error("Forbidden");
  }
  const access = await getDmThreadParticipantStatus(opts.threadId, opts.senderId);
  if (!access || access.memberStatus === "hidden") {
    throw new Error("Forbidden");
  }
  if (access.memberStatus === "pending" && !access.isCreator) {
    throw new Error("Accept the chain request before sending");
  }
  const plaintext = sanitizeChatMessageBody(opts.body, 4000);
  const storedBody = encryptDmBody(plaintext);
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const insertRow: Record<string, unknown> = {
    thread_id: opts.threadId,
    sender_id: opts.senderId,
    body: storedBody,
  };
  const replyId = String(opts.replyToMessageId || "").trim();
  if (replyId) insertRow.reply_to_message_id = replyId;

  let { data, error } = await admin
    .from("esi_dm_messages")
    .insert(insertRow)
    .select("id, thread_id, sender_id, body, created_at")
    .single();

  if (error && /reply_to_message_id|column|schema cache/i.test(error.message)) {
    const fallback = await admin
      .from("esi_dm_messages")
      .insert({
        thread_id: opts.threadId,
        sender_id: opts.senderId,
        body: storedBody,
      })
      .select("id, thread_id, sender_id, body, created_at")
      .single();
    data = fallback.data;
    error = fallback.error;
  }

  if (error) {
    if (missing(error.message)) throw new Error("Messaging tables not migrated yet");
    throw new Error(error.message);
  }
  if (!data) throw new Error("Failed to insert message");

  await admin
    .from("esi_dm_threads")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", opts.threadId);

  const { recordSeatMemory } = await import("@/lib/db/seat-memory");
  void recordSeatMemory({
    userId: opts.senderId,
    surface: "line",
    action: "post",
  }).catch(() => undefined);

  return {
    id: String(data.id),
    threadId: String(data.thread_id),
    senderId: String(data.sender_id),
    body: plaintext,
    createdAt: String(data.created_at),
  };
}

export async function getDmThreadParticipantStatus(
  threadId: string,
  userId: string,
): Promise<{ peerUserId: string; memberStatus: ChainMemberStatus; isCreator: boolean } | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("esi_dm_threads")
    .select("user_a, user_b, initiated_by, a_status, b_status")
    .eq("id", threadId)
    .maybeSingle();
  if (error || !data) return null;
  const isA = String(data.user_a) === userId;
  const isB = String(data.user_b) === userId;
  if (!isA && !isB) return null;
  return {
    peerUserId: isA ? String(data.user_b) : String(data.user_a),
    memberStatus: asMemberStatus(isA ? data.a_status : data.b_status),
    isCreator: String(data.initiated_by || "") === userId,
  };
}

export async function setDmThreadMemberStatus(opts: {
  threadId: string;
  userId: string;
  status: ChainMemberStatus;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  const { data, error } = await admin
    .from("esi_dm_threads")
    .select("user_a, user_b")
    .eq("id", opts.threadId)
    .maybeSingle();
  if (error) {
    if (statusColumnsMissing(error.message) || missing(error.message)) return;
    throw new Error(error.message);
  }
  if (!data) throw new Error("Forbidden");
  const isA = String(data.user_a) === opts.userId;
  const isB = String(data.user_b) === opts.userId;
  if (!isA && !isB) throw new Error("Forbidden");
  const patch = isA ? { a_status: opts.status } : { b_status: opts.status };
  const { error: updErr } = await admin.from("esi_dm_threads").update(patch).eq("id", opts.threadId);
  if (updErr && !statusColumnsMissing(updErr.message) && !missing(updErr.message)) {
    throw new Error(updErr.message);
  }
}
