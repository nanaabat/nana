import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { getMomentTarget } from "@/lib/db/ii1-reposts";

function missing(message: string): boolean {
  return /esi_moment_comments|esi_moment_comment_likes|esi_moment_comment_reactions|does not exist|relation/i.test(
    message,
  );
}

const BODY_MAX = 1000;

export type MomentCommentAuthor = {
  handle: string;
  displayName: string;
  avatarUrl?: string;
};

export type MomentComment = {
  id: string;
  momentId: string;
  authorId: string;
  parentId: string | null;
  body: string;
  pinned: boolean;
  createdAt: string;
  likeCount: number;
  likedByViewer: boolean;
  reactions: Array<{ emoji: string; count: number; reactedByMe: boolean }>;
  author: MomentCommentAuthor;
  replies: MomentComment[];
};

export type MomentCommentFlat = Omit<MomentComment, "replies">;

function trimBody(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").slice(0, BODY_MAX);
}

async function loadAuthors(
  admin: NonNullable<ReturnType<typeof createSupabaseServiceRoleClient>>,
  authorIds: string[],
): Promise<Map<string, MomentCommentAuthor>> {
  const map = new Map<string, MomentCommentAuthor>();
  if (authorIds.length === 0) return map;
  const { data } = await admin
    .from("esi_profiles")
    .select("user_id, handle, display_name, avatar_url")
    .in("user_id", authorIds);
  for (const p of data ?? []) {
    map.set(String(p.user_id), {
      handle: String(p.handle),
      displayName: String(p.display_name ?? p.handle),
      avatarUrl: p.avatar_url != null ? String(p.avatar_url) : undefined,
    });
  }
  return map;
}

function fallbackAuthor(): MomentCommentAuthor {
  return { handle: "user", displayName: "User" };
}

const MOMENT_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function countCommentsForMoments(
  momentIds: string[],
): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  const unique = [
    ...new Set(
      momentIds
        .map((id) => id.trim())
        .filter((id) => Boolean(id) && MOMENT_UUID_RE.test(id)),
    ),
  ];
  if (unique.length === 0) return map;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return map;

  const { data, error } = await admin
    .from("esi_moment_comments")
    .select("moment_id")
    .in("moment_id", unique);

  if (error) {
    if (!missing(error.message)) {
      console.error("[countCommentsForMoments]", error.message);
    }
    return map;
  }

  for (const row of data ?? []) {
    const id = String(row.moment_id);
    map.set(id, (map.get(id) ?? 0) + 1);
  }
  return map;
}

export async function listCommentsForMoment(
  momentId: string,
  viewerUserId?: string | null,
): Promise<{ comments: MomentComment[]; momentAuthorId: string | null }> {
  const moment = await getMomentTarget(momentId);
  if (!moment) return { comments: [], momentAuthorId: null };

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { comments: [], momentAuthorId: moment.userId };

  const { data, error } = await admin
    .from("esi_moment_comments")
    .select("id, moment_id, author_id, parent_id, body, pinned, created_at")
    .eq("moment_id", momentId)
    .order("created_at", { ascending: true })
    .limit(400);

  if (error) {
    if (missing(error.message)) return { comments: [], momentAuthorId: moment.userId };
    throw new Error(error.message);
  }

  const rows = data ?? [];
  if (rows.length === 0) return { comments: [], momentAuthorId: moment.userId };

  const commentIds = rows.map((r) => String(r.id));
  const authorIds = [...new Set(rows.map((r) => String(r.author_id)))];
  const { listReactionsForComments } = await import("@/lib/db/ii1-comment-reactions");
  const [authors, likesRes, viewerLikesRes, reactionMap] = await Promise.all([
    loadAuthors(admin, authorIds),
    admin.from("esi_moment_comment_likes").select("comment_id").in("comment_id", commentIds),
    viewerUserId
      ? admin
          .from("esi_moment_comment_likes")
          .select("comment_id")
          .eq("user_id", viewerUserId)
          .in("comment_id", commentIds)
      : Promise.resolve({ data: [] as { comment_id: string }[], error: null }),
    listReactionsForComments(commentIds, viewerUserId ?? null),
  ]);

  const likeCounts = new Map<string, number>();
  for (const row of likesRes.data ?? []) {
    const id = String(row.comment_id);
    likeCounts.set(id, (likeCounts.get(id) ?? 0) + 1);
  }
  const viewerLiked = new Set((viewerLikesRes.data ?? []).map((r) => String(r.comment_id)));

  const flats: MomentCommentFlat[] = rows.map((r) => {
    const id = String(r.id);
    const authorId = String(r.author_id);
    return {
      id,
      momentId: String(r.moment_id),
      authorId,
      parentId: r.parent_id != null ? String(r.parent_id) : null,
      body: String(r.body ?? ""),
      pinned: r.pinned === true,
      createdAt: String(r.created_at),
      likeCount: likeCounts.get(id) ?? 0,
      likedByViewer: viewerLiked.has(id),
      reactions: reactionMap.get(id) ?? [],
      author: authors.get(authorId) ?? fallbackAuthor(),
    };
  });

  const byId = new Map<string, MomentComment>();
  for (const c of flats) {
    byId.set(c.id, { ...c, replies: [] });
  }

  const roots: MomentComment[] = [];
  for (const c of flats) {
    const node = byId.get(c.id)!;
    if (c.parentId && byId.has(c.parentId)) {
      byId.get(c.parentId)!.replies.push(node);
    } else {
      roots.push(node);
    }
  }

  roots.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });

  return { comments: roots, momentAuthorId: moment.userId };
}

export async function createMomentComment(input: {
  momentId: string;
  authorId: string;
  body: string;
  parentId?: string | null;
}): Promise<MomentComment> {
  const body = trimBody(input.body);
  if (!body) throw new Error("Comment cannot be empty");

  const moment = await getMomentTarget(input.momentId);
  if (!moment) throw new Error("Post not found");
  if (moment.visibility === "private" && moment.userId !== input.authorId) {
    throw new Error("Cannot comment on this post");
  }

  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  let parentId: string | null = null;
  if (input.parentId) {
    const { data: parent, error: parentErr } = await admin
      .from("esi_moment_comments")
      .select("id, moment_id, parent_id, author_id")
      .eq("id", input.parentId)
      .maybeSingle();
    if (parentErr && !missing(parentErr.message)) throw new Error(parentErr.message);
    if (!parent || String(parent.moment_id) !== input.momentId) {
      throw new Error("Reply target not found");
    }
    parentId = parent.parent_id != null ? String(parent.parent_id) : String(parent.id);
  }

  const { data, error } = await admin
    .from("esi_moment_comments")
    .insert({
      moment_id: input.momentId,
      author_id: input.authorId,
      parent_id: parentId,
      body,
    })
    .select("id, moment_id, author_id, parent_id, body, pinned, created_at")
    .single();

  if (error) {
    if (missing(error.message)) throw new Error("Comments are not available yet");
    throw new Error(error.message);
  }

  const authors = await loadAuthors(admin, [input.authorId]);
  return {
    id: String(data.id),
    momentId: String(data.moment_id),
    authorId: String(data.author_id),
    parentId: data.parent_id != null ? String(data.parent_id) : null,
    body: String(data.body ?? ""),
    pinned: data.pinned === true,
    createdAt: String(data.created_at),
    likeCount: 0,
    likedByViewer: false,
    reactions: [],
    author: authors.get(input.authorId) ?? fallbackAuthor(),
    replies: [],
  };
}

export async function deleteMomentComment(input: {
  commentId: string;
  actorId: string;
}): Promise<{ momentId: string }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { data: row, error } = await admin
    .from("esi_moment_comments")
    .select("id, moment_id, author_id")
    .eq("id", input.commentId)
    .maybeSingle();

  if (error) {
    if (missing(error.message)) throw new Error("Comments are not available yet");
    throw new Error(error.message);
  }
  if (!row) throw new Error("Comment not found");

  const moment = await getMomentTarget(String(row.moment_id));
  const isCommentAuthor = String(row.author_id) === input.actorId;
  const isPostAuthor = moment?.userId === input.actorId;
  if (!isCommentAuthor && !isPostAuthor) {
    throw new Error("Not allowed to delete this comment");
  }

  const { error: delErr } = await admin
    .from("esi_moment_comments")
    .delete()
    .eq("id", input.commentId);

  if (delErr && !missing(delErr.message)) throw new Error(delErr.message);
  return { momentId: String(row.moment_id) };
}

export async function setCommentLiked(
  userId: string,
  commentId: string,
  on: boolean,
): Promise<{ likeCount: number; on: boolean; commentAuthorId: string; momentId: string }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { data: comment, error } = await admin
    .from("esi_moment_comments")
    .select("id, author_id, moment_id")
    .eq("id", commentId)
    .maybeSingle();

  if (error) {
    if (missing(error.message)) throw new Error("Comments are not available yet");
    throw new Error(error.message);
  }
  if (!comment) throw new Error("Comment not found");

  if (on) {
    const { error: upErr } = await admin.from("esi_moment_comment_likes").upsert(
      { user_id: userId, comment_id: commentId },
      { onConflict: "user_id,comment_id" },
    );
    if (upErr && !missing(upErr.message)) throw new Error(upErr.message);
  } else {
    const { error: delErr } = await admin
      .from("esi_moment_comment_likes")
      .delete()
      .eq("user_id", userId)
      .eq("comment_id", commentId);
    if (delErr && !missing(delErr.message)) throw new Error(delErr.message);
  }

  const { count } = await admin
    .from("esi_moment_comment_likes")
    .select("comment_id", { count: "exact", head: true })
    .eq("comment_id", commentId);

  return {
    likeCount: count ?? 0,
    on,
    commentAuthorId: String(comment.author_id),
    momentId: String(comment.moment_id),
  };
}

export async function setCommentPinned(input: {
  commentId: string;
  actorId: string;
  pinned: boolean;
}): Promise<{ pinned: boolean; momentId: string }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { data: comment, error } = await admin
    .from("esi_moment_comments")
    .select("id, moment_id, parent_id")
    .eq("id", input.commentId)
    .maybeSingle();

  if (error) {
    if (missing(error.message)) throw new Error("Comments are not available yet");
    throw new Error(error.message);
  }
  if (!comment) throw new Error("Comment not found");
  if (comment.parent_id != null) {
    throw new Error("Only top-level comments can be pinned");
  }

  const moment = await getMomentTarget(String(comment.moment_id));
  if (!moment || moment.userId !== input.actorId) {
    throw new Error("Only the post author can pin comments");
  }

  if (input.pinned) {
    await admin
      .from("esi_moment_comments")
      .update({ pinned: false, updated_at: new Date().toISOString() })
      .eq("moment_id", comment.moment_id)
      .eq("pinned", true);

    const { error: pinErr } = await admin
      .from("esi_moment_comments")
      .update({ pinned: true, updated_at: new Date().toISOString() })
      .eq("id", input.commentId);

    if (pinErr && !missing(pinErr.message)) throw new Error(pinErr.message);
    return { pinned: true, momentId: String(comment.moment_id) };
  }

  const { error: unpinErr } = await admin
    .from("esi_moment_comments")
    .update({ pinned: false, updated_at: new Date().toISOString() })
    .eq("id", input.commentId);

  if (unpinErr && !missing(unpinErr.message)) throw new Error(unpinErr.message);
  return { pinned: false, momentId: String(comment.moment_id) };
}

export async function getCommentById(commentId: string): Promise<{
  id: string;
  momentId: string;
  authorId: string;
  parentId: string | null;
  body: string;
} | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("esi_moment_comments")
    .select("id, moment_id, author_id, parent_id, body")
    .eq("id", commentId)
    .maybeSingle();
  if (error) {
    if (missing(error.message)) return null;
    throw new Error(error.message);
  }
  if (!data) return null;
  return {
    id: String(data.id),
    momentId: String(data.moment_id),
    authorId: String(data.author_id),
    parentId: data.parent_id != null ? String(data.parent_id) : null,
    body: String(data.body ?? ""),
  };
}
