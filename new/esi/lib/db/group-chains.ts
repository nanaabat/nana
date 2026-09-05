import { decryptDmBody, encryptDmBody } from "@/lib/chat/dm-crypto";
import { sanitizeChatMessageBody } from "@/lib/chat/message-security";
import { getProfileByHandle } from "@/lib/db/profiles";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { encodeChainReply, parseChainReply } from "@/lib/projects/chain-reply";
import {
  classifyChainFolder,
  groupChainThreadId,
  parseGroupChainThreadId,
  type ChainInboxFolder,
  type ChainMemberStatus,
} from "@/lib/projects/line-inbox";

function missing(message: string): boolean {
  return /esi_group_chain|does not exist|relation/i.test(message);
}

export type GroupChainSummary = {
  id: string;
  kind: "group";
  folder: ChainInboxFolder;
  memberStatus: ChainMemberStatus;
  isCreator: boolean;
  pinnedToPrimary: boolean;
  memberCount: number;
  peerHandle: string;
  peerDisplayName: string;
  updatedAt: string;
  lastBody?: string;
  lastAt?: string;
};

export type GroupChainMessage = {
  id: string;
  threadId: string;
  senderId: string;
  senderHandle?: string;
  senderDisplayName?: string;
  senderAvatarUrl?: string | null;
  body: string;
  createdAt: string;
};

type ChainSenderProfile = {
  handle: string;
  displayName: string;
  avatarUrl?: string;
};

async function loadSenderProfiles(
  userIds: string[],
): Promise<Map<string, ChainSenderProfile>> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin || userIds.length === 0) return new Map();
  const unique = [...new Set(userIds.map((id) => String(id || "").trim()).filter(Boolean))];
  if (!unique.length) return new Map();
  const { data } = await admin
    .from("esi_profiles")
    .select("user_id, handle, display_name, avatar_url")
    .in("user_id", unique);
  const map = new Map<string, ChainSenderProfile>();
  for (const row of data ?? []) {
    const userId = String((row as { user_id?: string }).user_id || "");
    if (!userId) continue;
    map.set(userId, {
      handle: String((row as { handle?: string }).handle ?? ""),
      displayName: String(
        (row as { display_name?: string }).display_name ??
          (row as { handle?: string }).handle ??
          "Member",
      ),
      avatarUrl:
        (row as { avatar_url?: string | null }).avatar_url != null
          ? String((row as { avatar_url: string }).avatar_url)
          : undefined,
    });
  }
  return map;
}

function attachSenderProfile(
  message: GroupChainMessage,
  profiles: Map<string, ChainSenderProfile>,
): GroupChainMessage {
  const profile = profiles.get(message.senderId);
  if (!profile) return message;
  return {
    ...message,
    senderHandle: profile.handle || undefined,
    senderDisplayName: profile.displayName,
    senderAvatarUrl: profile.avatarUrl ?? null,
  };
}

export async function createGroupChain(opts: {
  creatorUserId: string;
  name: string;
  memberHandles: string[];
}): Promise<{ threadId: string; chainId: string; invitedUserIds: string[] }> {
  const name = String(opts.name || "").trim().slice(0, 80);
  if (name.length < 1) throw new Error("Group name is required");
  const handles = [
    ...new Set(
      opts.memberHandles.map((h) => String(h || "").replace(/^@/, "").trim().toLowerCase()).filter(Boolean),
    ),
  ].slice(0, 24);
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  const invited: string[] = [];
  for (const handle of handles) {
    const profile = await getProfileByHandle(handle);
    if (!profile?.user_id || profile.user_id === opts.creatorUserId) continue;
    invited.push(profile.user_id);
  }
  if (!invited.length) throw new Error("Add at least one other person");
  const { data: created, error } = await admin
    .from("esi_group_chains")
    .insert({ name, created_by: opts.creatorUserId })
    .select("id")
    .single();
  if (error || !created?.id) {
    if (error && missing(error.message)) throw new Error("Group chain tables not migrated yet");
    throw new Error(error?.message || "Could not create group chain");
  }
  const chainId = String(created.id);
  const { error: memberErr } = await admin.from("esi_group_chain_members").insert([
    {
      chain_id: chainId,
      user_id: opts.creatorUserId,
      status: "accepted",
      invited_by: opts.creatorUserId,
    },
    ...invited.map((userId) => ({
      chain_id: chainId,
      user_id: userId,
      status: "pending",
      invited_by: opts.creatorUserId,
    })),
  ]);
  if (memberErr && !missing(memberErr.message)) throw new Error(memberErr.message);
  return { threadId: groupChainThreadId(chainId), chainId, invitedUserIds: invited };
}

export async function listGroupChainSummariesForUser(
  userId: string,
  pinnedIds?: Set<string>,
): Promise<GroupChainSummary[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data: memberships, error } = await admin
    .from("esi_group_chain_members")
    .select("chain_id, status")
    .eq("user_id", userId)
    .limit(80);
  if (error) {
    if (missing(error.message)) return [];
    throw new Error(error.message);
  }
  const rows = memberships ?? [];
  if (!rows.length) return [];
  const chainIds = rows.map((r) => String(r.chain_id));
  const statusByChain = new Map<string, ChainMemberStatus>();
  for (const row of rows) {
    const status = String(row.status);
    if (status === "accepted" || status === "pending" || status === "hidden") {
      statusByChain.set(String(row.chain_id), status);
    }
  }
  const { data: chains } = await admin
    .from("esi_group_chains")
    .select("id, name, created_by, updated_at")
    .in("id", chainIds);
  const { data: lastRows } = await admin
    .from("esi_group_chain_messages")
    .select("chain_id, body, created_at")
    .in("chain_id", chainIds)
    .order("created_at", { ascending: false })
    .limit(400);
  const latest = new Map<string, { body: string; created_at: string }>();
  for (const row of lastRows ?? []) {
    const id = String((row as { chain_id?: string }).chain_id || "");
    if (!id || latest.has(id)) continue;
    latest.set(id, {
      body: decryptDmBody(String((row as { body?: string }).body || "")),
      created_at: String((row as { created_at?: string }).created_at || ""),
    });
  }
  const summaries: GroupChainSummary[] = [];
  for (const row of chains ?? []) {
    const chainId = String(row.id);
    const memberStatus = statusByChain.get(chainId);
    if (!memberStatus) continue;
    const isCreator = String(row.created_by) === userId;
    const threadId = groupChainThreadId(chainId);
    const pinnedToPrimary = Boolean(pinnedIds?.has(threadId));
    const last = latest.get(chainId);
    summaries.push({
      id: threadId,
      kind: "group",
      folder: classifyChainFolder({ kind: "group", memberStatus, pinnedToPrimary, isCreator }),
      memberStatus,
      isCreator,
      pinnedToPrimary,
      memberCount: 1,
      peerHandle: "group",
      peerDisplayName: String(row.name || "Group"),
      updatedAt: last?.created_at || String(row.updated_at),
      lastBody: last?.body,
      lastAt: last?.created_at,
    });
  }
  return summaries;
}

async function memberOf(chainId: string, userId: string) {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data } = await admin
    .from("esi_group_chain_members")
    .select("status")
    .eq("chain_id", chainId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!data) return null;
  const status = String(data.status);
  if (status !== "accepted" && status !== "pending" && status !== "hidden") return null;
  return status as ChainMemberStatus;
}

export async function setGroupChainMemberStatus(opts: {
  threadId: string;
  userId: string;
  status: ChainMemberStatus;
}): Promise<void> {
  const chainId = parseGroupChainThreadId(opts.threadId);
  if (!chainId) throw new Error("Not a group chain");
  if (!(await memberOf(chainId, opts.userId))) throw new Error("Forbidden");
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  const { error } = await admin
    .from("esi_group_chain_members")
    .update({ status: opts.status })
    .eq("chain_id", chainId)
    .eq("user_id", opts.userId);
  if (error && !missing(error.message)) throw new Error(error.message);
}

export async function listGroupChainMessages(
  threadId: string,
  viewerUserId: string,
): Promise<GroupChainMessage[]> {
  const chainId = parseGroupChainThreadId(threadId);
  if (!chainId) throw new Error("Not a group chain");
  const status = await memberOf(chainId, viewerUserId);
  if (!status || status === "hidden") throw new Error("Forbidden");
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  // Pending invitees get no history until Accept (no RLS leak via service role).
  if (status === "pending") {
    return [];
  }
  const { data, error } = await admin
    .from("esi_group_chain_messages")
    .select("id, chain_id, sender_id, body, created_at")
    .eq("chain_id", chainId)
    .order("created_at", { ascending: true })
    .limit(200);
  if (error) {
    if (missing(error.message)) return [];
    throw new Error(error.message);
  }
  const messages = (data ?? []).map((row) => ({
    id: String(row.id),
    threadId: groupChainThreadId(String(row.chain_id)),
    senderId: String(row.sender_id),
    body: decryptDmBody(String(row.body)),
    createdAt: String(row.created_at),
  }));
  const profiles = await loadSenderProfiles(messages.map((m) => m.senderId));
  return messages.map((message) => attachSenderProfile(message, profiles));
}

export async function sendGroupChainMessage(opts: {
  threadId: string;
  senderId: string;
  body: string;
  replyToMessageId?: string | null;
  replyToAuthor?: string | null;
  replyToSnippet?: string | null;
}): Promise<GroupChainMessage> {
  const chainId = parseGroupChainThreadId(opts.threadId);
  if (!chainId) throw new Error("Not a group chain");
  const status = await memberOf(chainId, opts.senderId);
  if (!status || status === "hidden") throw new Error("Forbidden");
  if (status === "pending") {
    throw new Error("Accept the group invite before sending");
  }
  let plaintext = sanitizeChatMessageBody(opts.body, 4000);
  // Body may already carry encodeChainReply from the client; do not double-wrap.
  if (opts.replyToMessageId && !parseChainReply(plaintext)) {
    plaintext = encodeChainReply({
      messageId: opts.replyToMessageId,
      authorLabel: opts.replyToAuthor || "",
      snippet: opts.replyToSnippet || "",
      body: plaintext,
    });
  }
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  const insertRow: Record<string, unknown> = {
    chain_id: chainId,
    sender_id: opts.senderId,
    body: encryptDmBody(plaintext),
  };
  if (opts.replyToMessageId) insertRow.reply_to_message_id = opts.replyToMessageId;
  let { data, error } = await admin
    .from("esi_group_chain_messages")
    .insert(insertRow)
    .select("id, chain_id, sender_id, body, created_at")
    .single();
  if (error && /reply_to_message_id|column|schema cache/i.test(error.message)) {
    const fallback = await admin
      .from("esi_group_chain_messages")
      .insert({ chain_id: chainId, sender_id: opts.senderId, body: encryptDmBody(plaintext) })
      .select("id, chain_id, sender_id, body, created_at")
      .single();
    data = fallback.data;
    error = fallback.error;
  }
  if (error) {
    if (missing(error.message)) throw new Error("Group chain tables not migrated yet");
    throw new Error(error.message);
  }
  if (!data) throw new Error("Group chain message insert returned no row");
  await admin.from("esi_group_chains").update({ updated_at: new Date().toISOString() }).eq("id", chainId);
  const message: GroupChainMessage = {
    id: String(data.id),
    threadId: groupChainThreadId(String(data.chain_id)),
    senderId: String(data.sender_id),
    body: plaintext,
    createdAt: String(data.created_at),
  };
  const profiles = await loadSenderProfiles([message.senderId]);
  return attachSenderProfile(message, profiles);
}

export async function listAcceptedGroupMemberIds(threadId: string, exceptUserId?: string): Promise<string[]> {
  const chainId = parseGroupChainThreadId(threadId);
  if (!chainId) return [];
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data } = await admin.from("esi_group_chain_members").select("user_id, status").eq("chain_id", chainId);
  return (data ?? [])
    .filter((row) => String(row.status) === "accepted")
    .map((row) => String(row.user_id))
    .filter((id) => id && id !== exceptUserId);
}
