import { decryptDmBody, encryptDmBody } from "@/lib/chat/dm-crypto";
import { sanitizeChatMessageBody } from "@/lib/chat/message-security";
import {
  listReactionsForMessages,
  type DmReactionSummary,
} from "@/lib/db/esi-dm-reactions";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { getProfileByHandle, getProfileByUserId } from "@/lib/db/profiles";

function missing(message: string): boolean {
  return /esi_dm_threads|esi_dm_messages|does not exist|relation/i.test(message);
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
};

export type EsiDmMessage = {
  id: string;
  threadId: string;
  senderId: string;
  body: string;
  createdAt: string;
  reactions?: DmReactionSummary[];
};

export async function listDmThreadsForUser(userId: string): Promise<EsiDmThreadSummary[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data, error } = await admin
    .from("esi_dm_threads")
    .select("id, user_a, user_b, updated_at")
    .or(`user_a.eq.${userId},user_b.eq.${userId}`)
    .order("updated_at", { ascending: false })
    .limit(80);

  if (error) {
    if (missing(error.message)) return [];
    throw new Error(error.message);
  }

  const threads = data ?? [];
  const peerIds = threads.map((t) => (String(t.user_a) === userId ? String(t.user_b) : String(t.user_a)));
  const peerProfiles = await Promise.all(peerIds.map((id) => getProfileByUserId(id)));

  const summaries: EsiDmThreadSummary[] = [];
  for (let i = 0; i < threads.length; i++) {
    const t = threads[i]!;
    const peer = peerProfiles[i];
    if (!peer?.handle) continue;

    const { data: lastRows } = await admin
      .from("esi_dm_messages")
      .select("body, created_at")
      .eq("thread_id", t.id)
      .order("created_at", { ascending: false })
      .limit(1);

    const last = lastRows?.[0];
    summaries.push({
      id: String(t.id),
      peerUserId: peer.user_id,
      peerHandle: peer.handle,
      peerDisplayName: peer.display_name,
      peerAvatarUrl: peer.avatar_url ?? undefined,
      updatedAt: String(t.updated_at),
      lastBody: last ? decryptDmBody(String(last.body)) : undefined,
      lastAt: last ? String(last.created_at) : undefined,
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

  const { data: created, error } = await admin
    .from("esi_dm_threads")
    .insert({ user_a: userA, user_b: userB })
    .select("id")
    .single();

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
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data, error } = await admin
    .from("esi_dm_messages")
    .select("id, thread_id, sender_id, body, created_at")
    .eq("thread_id", threadId)
    .order("created_at", { ascending: true })
    .limit(Math.min(200, Math.max(1, limit)));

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
}): Promise<EsiDmMessage> {
  if (!(await assertThreadParticipant(opts.threadId, opts.senderId))) {
    throw new Error("Forbidden");
  }
  const plaintext = sanitizeChatMessageBody(opts.body, 4000);
  const storedBody = encryptDmBody(plaintext);
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { data, error } = await admin
    .from("esi_dm_messages")
    .insert({
      thread_id: opts.threadId,
      sender_id: opts.senderId,
      body: storedBody,
    })
    .select("id, thread_id, sender_id, body, created_at")
    .single();

  if (error) {
    if (missing(error.message)) throw new Error("Messaging tables not migrated yet");
    throw new Error(error.message);
  }

  await admin
    .from("esi_dm_threads")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", opts.threadId);

  return {
    id: String(data.id),
    threadId: String(data.thread_id),
    senderId: String(data.sender_id),
    body: plaintext,
    createdAt: String(data.created_at),
  };
}
