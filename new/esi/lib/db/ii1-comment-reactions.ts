import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { isAllowedDmReactionEmoji } from "@/lib/ii1/dm-reactions";

function missing(message: string): boolean {
  return /esi_moment_comment_reactions|does not exist|relation/i.test(message);
}

export type CommentReactionSummary = {
  emoji: string;
  count: number;
  reactedByMe: boolean;
};

export async function listReactionsForComments(
  commentIds: string[],
  viewerUserId: string | null,
): Promise<Map<string, CommentReactionSummary[]>> {
  const out = new Map<string, CommentReactionSummary[]>();
  if (commentIds.length === 0) return out;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return out;

  const { data, error } = await admin
    .from("esi_moment_comment_reactions")
    .select("comment_id, user_id, emoji")
    .in("comment_id", commentIds);

  if (error) {
    if (missing(error.message)) return out;
    throw new Error(error.message);
  }

  const bucket = new Map<string, Map<string, { count: number; reactedByMe: boolean }>>();
  for (const row of data ?? []) {
    const cid = String(row.comment_id);
    const emoji = String(row.emoji);
    if (!bucket.has(cid)) bucket.set(cid, new Map());
    const byEmoji = bucket.get(cid)!;
    const cur = byEmoji.get(emoji) ?? { count: 0, reactedByMe: false };
    cur.count += 1;
    if (viewerUserId && String(row.user_id) === viewerUserId) cur.reactedByMe = true;
    byEmoji.set(emoji, cur);
  }

  for (const [cid, byEmoji] of bucket) {
    out.set(
      cid,
      [...byEmoji.entries()].map(([emoji, v]) => ({
        emoji,
        count: v.count,
        reactedByMe: v.reactedByMe,
      })),
    );
  }
  return out;
}

export async function setCommentReaction(opts: {
  commentId: string;
  userId: string;
  emoji: string;
  on: boolean;
}): Promise<{ on: boolean; reactions: CommentReactionSummary[] }> {
  if (!isAllowedDmReactionEmoji(opts.emoji)) {
    throw new Error("Unsupported reaction");
  }
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { data: comment } = await admin
    .from("esi_moment_comments")
    .select("id")
    .eq("id", opts.commentId)
    .maybeSingle();
  if (!comment) throw new Error("Comment not found");

  if (opts.on) {
    const { error } = await admin.from("esi_moment_comment_reactions").upsert(
      {
        comment_id: opts.commentId,
        user_id: opts.userId,
        emoji: opts.emoji,
      },
      { onConflict: "comment_id,user_id,emoji" },
    );
    if (error) {
      if (missing(error.message)) throw new Error("Comment reaction tables not migrated yet");
      throw new Error(error.message);
    }
  } else {
    const { error } = await admin
      .from("esi_moment_comment_reactions")
      .delete()
      .eq("comment_id", opts.commentId)
      .eq("user_id", opts.userId)
      .eq("emoji", opts.emoji);
    if (error) {
      if (missing(error.message)) throw new Error("Comment reaction tables not migrated yet");
      throw new Error(error.message);
    }
  }

  const map = await listReactionsForComments([opts.commentId], opts.userId);
  return { on: opts.on, reactions: map.get(opts.commentId) ?? [] };
}
