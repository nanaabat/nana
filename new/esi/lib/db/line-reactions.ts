import { adminHasCapability } from "@/lib/auth/require-capability";
import { isBetaEngineerUser } from "@/lib/beta/membership";
import {
  listReactionsForMessages as listDmReactions,
  setDmMessageReaction,
  type DmReactionSummary,
} from "@/lib/db/esi-dm-reactions";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { isAllowedDmReactionEmoji } from "@/lib/ii1/dm-reactions";
import { userEmailForId } from "@/lib/db/line-product-chains";
import {
  chainKindFromThreadId,
  parseGroupChainThreadId,
} from "@/lib/projects/line-inbox";

export type LineReactionSummary = DmReactionSummary;

function missing(message: string): boolean {
  return /esi_line_message_reactions|does not exist|relation|schema cache/i.test(message);
}

function bucketReactions(
  rows: Array<{ message_id?: unknown; user_id?: unknown; emoji?: unknown }>,
  viewerUserId: string,
): Map<string, LineReactionSummary[]> {
  const out = new Map<string, LineReactionSummary[]>();
  const bucket = new Map<string, Map<string, { count: number; reactedByMe: boolean }>>();
  for (const row of rows) {
    const mid = String(row.message_id || "").trim();
    const emoji = String(row.emoji || "").trim();
    if (!mid || !emoji) continue;
    if (!bucket.has(mid)) bucket.set(mid, new Map());
    const byEmoji = bucket.get(mid)!;
    const cur = byEmoji.get(emoji) ?? { count: 0, reactedByMe: false };
    cur.count += 1;
    if (String(row.user_id) === viewerUserId) cur.reactedByMe = true;
    byEmoji.set(emoji, cur);
  }
  for (const [mid, byEmoji] of bucket) {
    out.set(
      mid,
      [...byEmoji.entries()].map(([emoji, v]) => ({
        emoji,
        count: v.count,
        reactedByMe: v.reactedByMe,
      })),
    );
  }
  return out;
}

export async function assertLineReactionAccess(opts: {
  userId: string;
  email?: string | null;
  threadId: string;
}): Promise<boolean> {
  const kind = chainKindFromThreadId(opts.threadId);
  if (!kind || kind === "vault") return false;
  const email = String(opts.email || "").trim().toLowerCase() || (await userEmailForId(opts.userId));
  if (kind === "direct") return true;
  if (kind === "lounge" || kind === "beta") {
    return isBetaEngineerUser(opts.userId, email);
  }
  if (kind === "team") {
    if (!email) return false;
    return adminHasCapability(email, "admin_console").catch(() => false);
  }
  if (kind === "group") {
    const admin = createSupabaseServiceRoleClient();
    const chainId = parseGroupChainThreadId(opts.threadId);
    if (!admin || !chainId) return false;
    const { data } = await admin
      .from("esi_group_chain_members")
      .select("user_id, status")
      .eq("chain_id", chainId)
      .eq("user_id", opts.userId)
      .maybeSingle();
    return Boolean(data) && String((data as { status?: unknown }).status) === "accepted";
  }
  return false;
}

export async function listLineReactionsForMessages(opts: {
  threadId: string;
  messageIds: string[];
  viewerUserId: string;
}): Promise<Map<string, LineReactionSummary[]>> {
  const ids = opts.messageIds.map((id) => String(id || "").trim()).filter(Boolean);
  const empty = new Map<string, LineReactionSummary[]>();
  if (ids.length === 0) return empty;

  const kind = chainKindFromThreadId(opts.threadId);
  if (kind === "direct") {
    return listDmReactions(ids, opts.viewerUserId);
  }

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return empty;
  const { data, error } = await admin
    .from("esi_line_message_reactions")
    .select("message_id, user_id, emoji")
    .eq("thread_id", opts.threadId)
    .in("message_id", ids);
  if (error) {
    if (missing(error.message)) return empty;
    throw new Error(error.message);
  }
  return bucketReactions(data ?? [], opts.viewerUserId);
}

export async function setLineMessageReaction(opts: {
  threadId: string;
  messageId: string;
  userId: string;
  email?: string | null;
  emoji: string;
  on: boolean;
}): Promise<{ on: boolean; reactions: LineReactionSummary[] }> {
  if (!isAllowedDmReactionEmoji(opts.emoji)) {
    throw new Error("Unsupported reaction");
  }
  const kind = chainKindFromThreadId(opts.threadId);
  if (kind === "direct") {
    return setDmMessageReaction({
      threadId: opts.threadId,
      messageId: opts.messageId,
      userId: opts.userId,
      emoji: opts.emoji,
      on: opts.on,
    });
  }
  if (!(await assertLineReactionAccess(opts))) {
    throw new Error("Forbidden");
  }

  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  if (opts.on) {
    const { error } = await admin.from("esi_line_message_reactions").upsert(
      {
        thread_id: opts.threadId.slice(0, 200),
        message_id: opts.messageId.slice(0, 80),
        user_id: opts.userId,
        emoji: opts.emoji,
      },
      { onConflict: "thread_id,message_id,user_id,emoji" },
    );
    if (error) {
      if (missing(error.message)) throw new Error("Reaction tables not migrated yet");
      throw new Error(error.message);
    }
  } else {
    const { error } = await admin
      .from("esi_line_message_reactions")
      .delete()
      .eq("thread_id", opts.threadId)
      .eq("message_id", opts.messageId)
      .eq("user_id", opts.userId)
      .eq("emoji", opts.emoji);
    if (error) {
      if (missing(error.message)) throw new Error("Reaction tables not migrated yet");
      throw new Error(error.message);
    }
  }

  const map = await listLineReactionsForMessages({
    threadId: opts.threadId,
    messageIds: [opts.messageId],
    viewerUserId: opts.userId,
  });
  return { on: opts.on, reactions: map.get(opts.messageId) ?? [] };
}

export async function attachLineReactions<T extends { id: string }>(
  threadId: string,
  messages: T[],
  viewerUserId: string,
): Promise<Array<T & { reactions: LineReactionSummary[] }>> {
  const map = await listLineReactionsForMessages({
    threadId,
    messageIds: messages.map((m) => m.id),
    viewerUserId,
  }).catch(() => new Map<string, LineReactionSummary[]>());
  return messages.map((m) => ({
    ...m,
    reactions: map.get(m.id) ?? [],
  }));
}
