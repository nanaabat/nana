import {
  displayNameFromEmail,
  initialFromEmail,
  isTeamChatChannelId,
  isTeamChatFeedKey,
  parseCustomTeamSlug,
  slugifyTeamChannelLabel,
  type TeamChatFeedKey,
  dmFeedKey,
} from "@/lib/admin/team-chat-channels";
import { decryptDmBody, encryptDmBody } from "@/lib/chat/dm-crypto";
import { notifyTeamChatRecipient, senderDisplayName } from "@/lib/chat/inbox-notify";
import type { MentionMember } from "@/lib/chat/mentions";
import { sanitizeChatMessageBody } from "@/lib/chat/message-security";
import { recordChatMentions } from "@/lib/db/chat-social";
import { fetchTeamAdminRoster } from "@/lib/db/team-admins";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export type TeamChatMessageRow = {
  id: string;
  channel: string;
  author_user_id: string;
  author_email: string;
  body: string;
  parent_id: string | null;
  created_at: string;
};

export type TeamChatFeedMessage = {
  id: string;
  type: "message" | "reply";
  thread_id: string;
  channel: string;
  author_user_id: string;
  author_email: string;
  author_name: string;
  author_initial: string;
  body: string;
  created_at: string;
  reply_count?: number;
  pinned?: boolean;
};

export type TeamChatDmThread = {
  id: string;
  peer_email: string;
  peer_name: string;
  last_message_at: string | null;
  last_preview: string | null;
};

export type TeamChatInboxItem = {
  id: string;
  channel: string;
  channel_label: string;
  thread_id: string;
  author_name: string;
  body: string;
  created_at: string;
};

export type TeamChatCustomChannel = {
  slug: string;
  label: string;
  description: string;
  created_by_email: string;
  created_at: string;
};

export const TEAM_CHAT_MIGRATION_HINT =
  "Team chat tables are missing. Apply migrations 20260631180000_team_chat.sql, 20260701120000_team_chat_dms_pins.sql, and 20260701140000_chat_channels_dms.sql in Supabase.";

function isMissingTable(message: string): boolean {
  return /esi_team_chat|relation|does not exist|could not find the table/i.test(message);
}

export function formatTeamChatDbError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (isMissingTable(message)) return TEAM_CHAT_MIGRATION_HINT;
  if (/SUPABASE_SERVICE_ROLE_KEY required/i.test(message)) {
    return "Chat storage is not configured (SUPABASE_SERVICE_ROLE_KEY missing on server).";
  }
  return message;
}

export async function getTeamChatDbStatus(): Promise<"ready" | "missing" | "unconfigured"> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return "unconfigured";

  const { error } = await admin.from("esi_team_chat_messages").select("id").limit(1);
  if (error) {
    if (isMissingTable(error.message)) return "missing";
    throw new Error(error.message);
  }
  return "ready";
}

function mapRow(raw: Record<string, unknown>): TeamChatMessageRow {
  return {
    id: String(raw.id),
    channel: String(raw.channel),
    author_user_id: String(raw.author_user_id),
    author_email: String(raw.author_email),
    body: decryptDmBody(String(raw.body)),
    parent_id: raw.parent_id ? String(raw.parent_id) : null,
    created_at: String(raw.created_at),
  };
}

function orderedEmails(a: string, b: string): [string, string] {
  const x = a.trim().toLowerCase();
  const y = b.trim().toLowerCase();
  return x < y ? [x, y] : [y, x];
}

export async function listTeamCustomChannels(): Promise<TeamChatCustomChannel[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data, error } = await admin
    .from("esi_team_chat_custom_channels")
    .select("*")
    .order("created_at", { ascending: true });

  if (error) {
    if (isMissingTable(error.message)) return [];
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => ({
    slug: String(row.slug),
    label: String(row.label),
    description: String(row.description ?? ""),
    created_by_email: String(row.created_by_email),
    created_at: String(row.created_at),
  }));
}

export async function createTeamCustomChannel(input: {
  label: string;
  description?: string;
  created_by_email: string;
}): Promise<TeamChatCustomChannel> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const label = input.label.trim().slice(0, 64);
  if (label.length < 2) throw new Error("Channel name is too short");

  let slug = slugifyTeamChannelLabel(label);
  if (slug.length < 2) throw new Error("Invalid channel name");

  const existing = await listTeamCustomChannels();
  const taken = new Set(existing.map((c) => c.slug));
  let candidate = slug;
  let n = 2;
  while (taken.has(candidate)) {
    candidate = `${slug}-${n}`;
    n += 1;
  }
  slug = candidate;

  const { data, error } = await admin
    .from("esi_team_chat_custom_channels")
    .insert({
      slug,
      label,
      description: (input.description ?? "").trim().slice(0, 200),
      created_by_email: input.created_by_email.trim().toLowerCase(),
    })
    .select("*")
    .single();

  if (error) throw new Error(formatTeamChatDbError(error));

  return {
    slug: String(data.slug),
    label: String(data.label),
    description: String(data.description ?? ""),
    created_by_email: String(data.created_by_email),
    created_at: String(data.created_at),
  };
}

async function teamCustomChannelExists(slug: string): Promise<boolean> {
  const channels = await listTeamCustomChannels();
  return channels.some((c) => c.slug === slug);
}

export async function assertFeedAccess(feedKey: TeamChatFeedKey, userEmail: string): Promise<void> {
  const email = userEmail.trim().toLowerCase();
  if (isTeamChatChannelId(feedKey)) return;

  const customSlug = parseCustomTeamSlug(feedKey);
  if (customSlug) {
    if (!(await teamCustomChannelExists(customSlug))) throw new Error("Channel not found");
    return;
  }

  const threadId = feedKey.startsWith("dm:") ? feedKey.slice(3) : null;
  if (!threadId) throw new Error("Invalid conversation");

  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { data, error } = await admin
    .from("esi_team_chat_dm_threads")
    .select("email_a, email_b")
    .eq("id", threadId)
    .maybeSingle();

  if (error) {
    if (isMissingTable(error.message)) throw new Error(TEAM_CHAT_MIGRATION_HINT);
    throw new Error(error.message);
  }
  if (!data) throw new Error("Conversation not found");
  const a = String(data.email_a);
  const b = String(data.email_b);
  if (email !== a && email !== b) throw new Error("Not a participant in this DM");
}

export async function getOrCreateDmThread(
  userEmail: string,
  peerEmail: string
): Promise<{ id: string; peer_email: string; peer_name: string }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const me = userEmail.trim().toLowerCase();
  const peer = peerEmail.trim().toLowerCase();
  if (me === peer) throw new Error("Cannot DM yourself");
  if (!peer.includes("@")) throw new Error("Invalid email");

  const roster = await fetchTeamAdminRoster();
  if (!roster.some((r) => r.email === peer)) throw new Error("Can only DM team admins");

  const [email_a, email_b] = orderedEmails(me, peer);

  const { data: existing, error: selectError } = await admin
    .from("esi_team_chat_dm_threads")
    .select("id")
    .eq("email_a", email_a)
    .eq("email_b", email_b)
    .maybeSingle();

  if (selectError) {
    if (isMissingTable(selectError.message)) throw new Error(TEAM_CHAT_MIGRATION_HINT);
    throw new Error(selectError.message);
  }

  if (existing?.id) {
    return { id: String(existing.id), peer_email: peer, peer_name: displayNameFromEmail(peer) };
  }

  const { data, error } = await admin
    .from("esi_team_chat_dm_threads")
    .insert({ email_a, email_b })
    .select("id")
    .single();

  if (error) throw new Error(formatTeamChatDbError(error));
  return { id: String(data.id), peer_email: peer, peer_name: displayNameFromEmail(peer) };
}

export async function listDmThreadsForUser(userEmail: string): Promise<TeamChatDmThread[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const me = userEmail.trim().toLowerCase();
  const { data, error } = await admin
    .from("esi_team_chat_dm_threads")
    .select("id, email_a, email_b, created_at")
    .or(`email_a.eq.${me},email_b.eq.${me}`)
    .order("created_at", { ascending: false });

  if (error) {
    if (isMissingTable(error.message)) return [];
    throw new Error(error.message);
  }

  const threads: TeamChatDmThread[] = [];
  for (const row of data ?? []) {
    const a = String(row.email_a);
    const b = String(row.email_b);
    const peer = a === me ? b : a;
    const feedKey = dmFeedKey(String(row.id));
    const messages = await listTeamChatMessages({ channel: feedKey, limit: 1 });
    const last = messages[messages.length - 1];
    threads.push({
      id: String(row.id),
      peer_email: peer,
      peer_name: displayNameFromEmail(peer),
      last_message_at: last?.created_at ?? String(row.created_at),
      last_preview: last?.body.slice(0, 80) ?? null,
    });
  }

  return threads.sort((x, y) =>
    (y.last_message_at ?? "").localeCompare(x.last_message_at ?? "")
  );
}

export async function listTeamChatMessages(params: {
  channel: string;
  since?: string;
  limit?: number;
}): Promise<TeamChatMessageRow[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  let query = admin
    .from("esi_team_chat_messages")
    .select("*")
    .eq("channel", params.channel)
    .order("created_at", { ascending: true })
    .limit(Math.min(params.limit ?? 200, 400));

  if (params.since) query = query.gt("created_at", params.since);

  const { data, error } = await query;
  if (error) {
    if (isMissingTable(error.message)) return [];
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => mapRow(row as Record<string, unknown>));
}

async function pinnedIdsForChannel(channel: string): Promise<Set<string>> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return new Set();

  const { data, error } = await admin
    .from("esi_team_chat_pins")
    .select("message_id")
    .eq("channel", channel);

  if (error) {
    if (isMissingTable(error.message)) return new Set();
    throw new Error(error.message);
  }

  return new Set((data ?? []).map((r) => String(r.message_id)));
}

export async function fetchTeamChatFeed(
  channel: TeamChatFeedKey,
  since?: string
): Promise<TeamChatFeedMessage[]> {
  const rows = await listTeamChatMessages({ channel, since, limit: since ? 100 : 200 });
  const pinned = await pinnedIdsForChannel(channel);
  const tops = rows.filter((r) => !r.parent_id);
  const repliesByParent = new Map<string, TeamChatMessageRow[]>();

  for (const row of rows) {
    if (!row.parent_id) continue;
    const list = repliesByParent.get(row.parent_id) ?? [];
    list.push(row);
    repliesByParent.set(row.parent_id, list);
  }

  const messages: TeamChatFeedMessage[] = [];

  for (const top of tops) {
    if (since && top.created_at <= since) {
      const replies = repliesByParent.get(top.id) ?? [];
      for (const reply of replies) {
        if (reply.created_at > since) {
          messages.push({
            id: reply.id,
            type: "reply",
            thread_id: top.id,
            channel,
            author_user_id: reply.author_user_id,
            author_email: reply.author_email,
            author_name: displayNameFromEmail(reply.author_email),
            author_initial: initialFromEmail(reply.author_email),
            body: reply.body,
            created_at: reply.created_at,
            pinned: pinned.has(reply.id),
          });
        }
      }
      continue;
    }

    const replies = repliesByParent.get(top.id) ?? [];
    messages.push({
      id: top.id,
      type: "message",
      thread_id: top.id,
      channel,
      author_user_id: top.author_user_id,
      author_email: top.author_email,
      author_name: displayNameFromEmail(top.author_email),
      author_initial: initialFromEmail(top.author_email),
      body: top.body,
      created_at: top.created_at,
      reply_count: replies.length,
      pinned: pinned.has(top.id),
    });

    for (const reply of replies) {
      if (since && reply.created_at <= since) continue;
      messages.push({
        id: reply.id,
        type: "reply",
        thread_id: top.id,
        channel,
        author_user_id: reply.author_user_id,
        author_email: reply.author_email,
        author_name: displayNameFromEmail(reply.author_email),
        author_initial: initialFromEmail(reply.author_email),
        body: reply.body,
        created_at: reply.created_at,
        pinned: pinned.has(reply.id),
      });
    }
  }

  return messages.sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export async function fetchTeamChatInbox(userEmail: string, limit = 40): Promise<TeamChatInboxItem[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const me = userEmail.trim().toLowerCase();
  const items: TeamChatInboxItem[] = [];
  const seen = new Set<string>();
  const customChannels = await listTeamCustomChannels();

  function channelLabel(ch: string): string {
    if (isTeamChatChannelId(ch)) return `#${ch}`;
    if (ch.startsWith("dm:")) return "Direct message";
    if (ch.startsWith("custom:")) {
      const slug = parseCustomTeamSlug(ch);
      const custom = customChannels.find((c) => c.slug === slug);
      return `#${custom?.label ?? slug ?? ch}`;
    }
    return ch;
  }

  function pushItem(item: TeamChatInboxItem) {
    if (seen.has(item.id)) return;
    seen.add(item.id);
    items.push(item);
  }

  function pushRow(
    row: {
      id: string;
      channel: string;
      parent_id: string | null;
      author_email: string;
      body: string;
      created_at: string;
    },
    labelOverride?: string
  ) {
    pushItem({
      id: row.id,
      channel: row.channel,
      channel_label: labelOverride ?? channelLabel(row.channel),
      thread_id: String(row.parent_id ?? row.id),
      author_name: displayNameFromEmail(row.author_email),
      body: row.body,
      created_at: row.created_at,
    });
  }

  const { data: myPosts, error: postsError } = await admin
    .from("esi_team_chat_messages")
    .select("id, channel")
    .eq("author_email", me)
    .is("parent_id", null)
    .order("created_at", { ascending: false })
    .limit(100);

  if (postsError) {
    if (isMissingTable(postsError.message)) return [];
    throw new Error(postsError.message);
  }

  const threadIds = (myPosts ?? []).map((p) => String(p.id));
  if (threadIds.length) {
    const { data: replies, error: repliesError } = await admin
      .from("esi_team_chat_messages")
      .select("id, channel, parent_id, author_email, body, created_at")
      .in("parent_id", threadIds)
      .neq("author_email", me)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (repliesError) throw new Error(repliesError.message);
    for (const row of replies ?? []) {
      pushRow({
        id: String(row.id),
        channel: String(row.channel),
        parent_id: row.parent_id ? String(row.parent_id) : null,
        author_email: String(row.author_email),
        body: String(row.body),
        created_at: String(row.created_at),
      });
    }
  }

  const dmThreads = await listDmThreadsForUser(me);
  for (const dm of dmThreads) {
    const feedKey = dmFeedKey(dm.id);
    const rows = await listTeamChatMessages({ channel: feedKey, limit: 100 });
    const label = `@${dm.peer_name}`;
    for (const row of rows) {
      if (row.author_email === me) continue;
      pushRow(row, label);
    }
  }

  const { data: myReplies, error: myRepliesError } = await admin
    .from("esi_team_chat_messages")
    .select("parent_id, channel")
    .eq("author_email", me)
    .not("parent_id", "is", null)
    .limit(200);

  if (myRepliesError) throw new Error(myRepliesError.message);

  const participatedParentIds = new Set<string>();
  for (const row of myReplies ?? []) {
    const parentId = String(row.parent_id);
    if (!threadIds.includes(parentId)) participatedParentIds.add(parentId);
  }

  if (participatedParentIds.size) {
    const { data: replies, error: repliesError } = await admin
      .from("esi_team_chat_messages")
      .select("id, channel, parent_id, author_email, body, created_at")
      .in("parent_id", [...participatedParentIds])
      .neq("author_email", me)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (repliesError) throw new Error(repliesError.message);
    for (const row of replies ?? []) {
      pushRow({
        id: String(row.id),
        channel: String(row.channel),
        parent_id: row.parent_id ? String(row.parent_id) : null,
        author_email: String(row.author_email),
        body: String(row.body),
        created_at: String(row.created_at),
      });
    }
  }

  return items
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, limit);
}

export async function toggleTeamChatPin(input: {
  channel: TeamChatFeedKey;
  message_id: string;
  pinned_by_email: string;
  pin: boolean;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  if (input.pin) {
    const { error } = await admin.from("esi_team_chat_pins").upsert(
      {
        channel: input.channel,
        message_id: input.message_id,
        pinned_by_email: input.pinned_by_email.trim().toLowerCase(),
      },
      { onConflict: "channel,message_id" }
    );
    if (error) {
      if (isMissingTable(error.message)) throw new Error(TEAM_CHAT_MIGRATION_HINT);
      throw new Error(error.message);
    }
    return;
  }

  const { error } = await admin
    .from("esi_team_chat_pins")
    .delete()
    .eq("channel", input.channel)
    .eq("message_id", input.message_id);

  if (error) throw new Error(error.message);
}

export async function listPinnedMessages(channel: TeamChatFeedKey): Promise<TeamChatFeedMessage[]> {
  const feed = await fetchTeamChatFeed(channel);
  return feed.filter((m) => m.pinned && m.type === "message");
}

export async function createTeamChatMessage(input: {
  channel: TeamChatFeedKey;
  author_user_id: string;
  author_email: string;
  body: string;
  parent_id?: string | null;
}): Promise<TeamChatMessageRow> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  await assertFeedAccess(input.channel, input.author_email);
  const body = sanitizeChatMessageBody(input.body, 8000);

  if (input.parent_id) {
    const { data: parent, error: parentError } = await admin
      .from("esi_team_chat_messages")
      .select("id, channel, parent_id")
      .eq("id", input.parent_id)
      .maybeSingle();

    if (parentError) throw new Error(parentError.message);
    if (!parent) throw new Error("Thread not found");
    if (parent.parent_id) throw new Error("Cannot reply to a reply");
    if (String(parent.channel) !== input.channel) throw new Error("Thread channel mismatch");
  }

  const { data, error } = await admin
    .from("esi_team_chat_messages")
    .insert({
      channel: input.channel,
      author_user_id: input.author_user_id,
      author_email: input.author_email.trim().toLowerCase(),
      body: encryptDmBody(body),
      parent_id: input.parent_id ?? null,
    })
    .select("*")
    .single();

  if (error) throw new Error(formatTeamChatDbError(error));
  const row = mapRow(data as Record<string, unknown>);

  const roster = await teamMentionRoster(input.author_email);
  await recordChatMentions({
    surface: "team_chat",
    message_id: row.id,
    feed_key: input.channel,
    author_email: input.author_email,
    body,
    roster,
  });

  void notifyTeamChatMessageRecipients({
    channel: input.channel,
    author_email: input.author_email,
    body,
    parent_id: input.parent_id ?? null,
  });

  return row;
}

async function teamMentionRoster(authorEmail: string): Promise<MentionMember[]> {
  const roster = await fetchTeamChatRoster(authorEmail);
  const me = authorEmail.trim().toLowerCase();
  return [
    ...roster.map((m) => ({ email: m.email, name: m.name })),
    { email: me, name: displayNameFromEmail(me) },
  ];
}

async function notifyTeamChatMessageRecipients(input: {
  channel: TeamChatFeedKey;
  author_email: string;
  body: string;
  parent_id: string | null;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;

  const me = input.author_email.trim().toLowerCase();
  const senderName = senderDisplayName(me);
  const isDm = input.channel.startsWith("dm:");
  const isReply = Boolean(input.parent_id);

  if (isDm) {
    const threadId = input.channel.startsWith("dm:") ? input.channel.slice(3) : null;
    if (!threadId) return;

    const { data: dmRow } = await admin
      .from("esi_team_chat_dm_threads")
      .select("email_a, email_b")
      .eq("id", threadId)
      .maybeSingle();

    if (!dmRow) return;
    const a = String(dmRow.email_a);
    const b = String(dmRow.email_b);
    const peer = a === me ? b : a;

    await notifyTeamChatRecipient({
      recipient_email: peer,
      sender_email: me,
      sender_name: senderName,
      body: input.body,
      context_label: "Direct message",
      is_dm: true,
      is_reply: isReply,
    });
    return;
  }

  if (!input.parent_id) return;

  const { data: parent } = await admin
    .from("esi_team_chat_messages")
    .select("author_email, channel")
    .eq("id", input.parent_id)
    .maybeSingle();

  if (!parent) return;
  const recipient = String(parent.author_email).trim().toLowerCase();
  if (!recipient || recipient === me) return;

  let contextLabel = await channelLabelForNotify(String(parent.channel));
  await notifyTeamChatRecipient({
    recipient_email: recipient,
    sender_email: me,
    sender_name: senderName,
    body: input.body,
    context_label: contextLabel,
    is_dm: false,
    is_reply: true,
  });
}

async function channelLabelForNotify(channel: string): Promise<string> {
  if (isTeamChatChannelId(channel)) return `#${channel}`;
  if (channel.startsWith("custom:")) {
    const slug = parseCustomTeamSlug(channel);
    const custom = (await listTeamCustomChannels()).find((c) => c.slug === slug);
    return `#${custom?.label ?? slug ?? channel}`;
  }
  return channel;
}

export async function fetchTeamChatRoster(currentEmail: string) {
  const me = currentEmail.trim().toLowerCase();
  const roster = await fetchTeamAdminRoster();
  return roster
    .filter((r) => r.email !== me)
    .map((r) => ({
      email: r.email,
      name: displayNameFromEmail(r.email),
      source: r.source,
    }));
}
