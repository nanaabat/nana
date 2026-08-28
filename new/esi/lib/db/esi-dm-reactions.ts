import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { isAllowedDmReactionEmoji, listAllowedDmReactionEmojis } from "@/lib/ii1/dm-reactions";

export type { Ii1DmReactionEmoji } from "@/lib/ii1/dm-reactions";
export { isAllowedDmReactionEmoji, listAllowedDmReactionEmojis };

function missing(message: string): boolean {
  return /esi_dm_message_reactions|esi_dm_messages|does not exist|relation/i.test(message);
}

export type DmReactionSummary = {
  emoji: string;
  count: number;
  reactedByMe: boolean;
};

async function assertMessageInThread(
  messageId: string,
  threadId: string,
  userId: string,
): Promise<boolean> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return false;
  const { data: thread } = await admin
    .from("esi_dm_threads")
    .select("id, user_a, user_b")
    .eq("id", threadId)
    .maybeSingle();
  if (!thread) return false;
  if (String(thread.user_a) !== userId && String(thread.user_b) !== userId) return false;

  const { data: msg } = await admin
    .from("esi_dm_messages")
    .select("id, thread_id")
    .eq("id", messageId)
    .maybeSingle();
  if (!msg) return false;
  return String(msg.thread_id) === threadId;
}

export async function listReactionsForMessages(
  messageIds: string[],
  viewerUserId: string,
): Promise<Map<string, DmReactionSummary[]>> {
  const out = new Map<string, DmReactionSummary[]>();
  if (messageIds.length === 0) return out;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return out;

  const { data, error } = await admin
    .from("esi_dm_message_reactions")
    .select("message_id, user_id, emoji")
    .in("message_id", messageIds);

  if (error) {
    if (missing(error.message)) return out;
    throw new Error(error.message);
  }

  const bucket = new Map<string, Map<string, { count: number; reactedByMe: boolean }>>();
  for (const row of data ?? []) {
    const mid = String(row.message_id);
    const emoji = String(row.emoji);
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

export async function setDmMessageReaction(opts: {
  threadId: string;
  messageId: string;
  userId: string;
  emoji: string;
  on: boolean;
}): Promise<{ on: boolean; reactions: DmReactionSummary[] }> {
  if (!isAllowedDmReactionEmoji(opts.emoji)) {
    throw new Error("Unsupported reaction");
  }
  if (!(await assertMessageInThread(opts.messageId, opts.threadId, opts.userId))) {
    throw new Error("Forbidden");
  }

  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  if (opts.on) {
    const { error } = await admin.from("esi_dm_message_reactions").upsert(
      {
        message_id: opts.messageId,
        user_id: opts.userId,
        emoji: opts.emoji,
      },
      { onConflict: "message_id,user_id,emoji" },
    );
    if (error) {
      if (missing(error.message)) throw new Error("Reaction tables not migrated yet");
      throw new Error(error.message);
    }
  } else {
    const { error } = await admin
      .from("esi_dm_message_reactions")
      .delete()
      .eq("message_id", opts.messageId)
      .eq("user_id", opts.userId)
      .eq("emoji", opts.emoji);
    if (error) {
      if (missing(error.message)) throw new Error("Reaction tables not migrated yet");
      throw new Error(error.message);
    }
  }

  const map = await listReactionsForMessages([opts.messageId], opts.userId);
  return { on: opts.on, reactions: map.get(opts.messageId) ?? [] };
}
