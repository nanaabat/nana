import { displayNameFromEmail } from "@/lib/admin/team-chat-channels";
import { resolveMentionHandles, type MentionMember } from "@/lib/chat/mentions";
import { notifyMentionRecipient, senderDisplayName } from "@/lib/chat/inbox-notify";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export type ChatSurface = "beta_lounge" | "team_chat";

export const INBOX_CURSOR_KEY = "__inbox__";

export type ChatMentionRow = {
  id: string;
  surface: ChatSurface;
  message_id: string;
  feed_key: string;
  mentioned_email: string;
  author_email: string;
  body_preview: string;
  created_at: string;
};

export type UnreadSummary = {
  total: number;
  inbox_unread: number;
  mentions_unread: number;
  by_feed: Record<string, number>;
};

function isMissingTable(message: string): boolean {
  return /esi_chat_mentions|esi_chat_read_cursors|relation|does not exist/i.test(message);
}

export async function recordChatMentions(input: {
  surface: ChatSurface;
  message_id: string;
  feed_key: string;
  author_email: string;
  body: string;
  roster: MentionMember[];
  is_staff?: boolean;
}): Promise<void> {
  const resolved = resolveMentionHandles(input.body, input.roster);
  if (!resolved.length) return;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;

  const author = input.author_email.trim().toLowerCase();
  const preview = input.body.trim().slice(0, 200);
  const senderName = senderDisplayName(author, input.is_staff);

  const rows = resolved
    .filter((r) => r.email !== author)
    .map((r) => ({
      surface: input.surface,
      message_id: input.message_id,
      feed_key: input.feed_key,
      mentioned_email: r.email,
      author_email: author,
      body_preview: preview,
    }));

  if (!rows.length) return;

  const { error } = await admin.from("esi_chat_mentions").insert(rows);
  if (error) {
    if (isMissingTable(error.message)) return;
    throw new Error(error.message);
  }

  for (const row of rows) {
    void notifyMentionRecipient({
      surface: input.surface,
      recipient_email: row.mentioned_email,
      sender_email: author,
      sender_name: senderName,
      feed_key: input.feed_key,
      body: input.body,
    });
  }
}

export async function listMentionsForUser(
  surface: ChatSurface,
  userEmail: string,
  limit = 40
): Promise<ChatMentionRow[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const me = userEmail.trim().toLowerCase();
  const { data, error } = await admin
    .from("esi_chat_mentions")
    .select("*")
    .eq("surface", surface)
    .eq("mentioned_email", me)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    if (isMissingTable(error.message)) return [];
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => ({
    id: String(row.id),
    surface: surface,
    message_id: String(row.message_id),
    feed_key: String(row.feed_key),
    mentioned_email: String(row.mentioned_email),
    author_email: String(row.author_email),
    body_preview: String(row.body_preview),
    created_at: String(row.created_at),
  }));
}

export async function markChatFeedRead(input: {
  surface: ChatSurface;
  user_email: string;
  feed_key: string;
  read_at?: string;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;

  const email = input.user_email.trim().toLowerCase();
  const readAt = input.read_at ?? new Date().toISOString();

  const { error } = await admin.from("esi_chat_read_cursors").upsert(
    {
      user_email: email,
      surface: input.surface,
      feed_key: input.feed_key,
      last_read_at: readAt,
    },
    { onConflict: "user_email,surface,feed_key" }
  );

  if (error) {
    if (isMissingTable(error.message)) return;
    throw new Error(error.message);
  }
}

export async function getReadCursor(
  surface: ChatSurface,
  userEmail: string,
  feedKey: string
): Promise<string | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const { data, error } = await admin
    .from("esi_chat_read_cursors")
    .select("last_read_at")
    .eq("user_email", userEmail.trim().toLowerCase())
    .eq("surface", surface)
    .eq("feed_key", feedKey)
    .maybeSingle();

  if (error) {
    if (isMissingTable(error.message)) return null;
    throw new Error(error.message);
  }

  return data?.last_read_at ? String(data.last_read_at) : null;
}

export async function getReadCursors(
  surface: ChatSurface,
  userEmail: string,
  feedKeys: string[]
): Promise<Map<string, string>> {
  const admin = createSupabaseServiceRoleClient();
  const out = new Map<string, string>();
  if (!admin || !feedKeys.length) return out;

  const { data, error } = await admin
    .from("esi_chat_read_cursors")
    .select("feed_key, last_read_at")
    .eq("user_email", userEmail.trim().toLowerCase())
    .eq("surface", surface)
    .in("feed_key", feedKeys);

  if (error) {
    if (isMissingTable(error.message)) return out;
    throw new Error(error.message);
  }

  for (const row of data ?? []) {
    out.set(String(row.feed_key), String(row.last_read_at));
  }
  return out;
}

export function mentionInboxLabel(surface: ChatSurface, feedKey: string): string {
  if (feedKey.startsWith("dm:")) return "Direct message";
  if (feedKey.startsWith("custom:")) return `#${feedKey.slice(7)}`;
  if (surface === "team_chat" && !feedKey.includes(":")) return `#${feedKey}`;
  return `#${feedKey}`;
}

export function mentionAuthorName(email: string, isStaff?: boolean): string {
  if (isStaff) return "Esi team";
  return displayNameFromEmail(email);
}
