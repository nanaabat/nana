import { decryptDmBody, encryptDmBody } from "@/lib/chat/dm-crypto";
import {
  customChannelKey,
  dmFeedKey,
  parseCustomSlug,
  parseDmThreadId,
  slugifyChannelLabel,
} from "@/lib/beta/lounge-feed-keys";
import { isBetaLoungeKind } from "@/lib/beta/lounge-kinds";
import { channelForKind } from "@/lib/beta/lounge-channels";
import { loungePeerKey, resolveLoungePeerKey } from "@/lib/beta/lounge-peer-key";
import { isEmailAdmin } from "@/lib/auth/require-admin";
import { fetchTeamAdminRoster } from "@/lib/db/team-admins";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { isSubscriptionRowActive } from "@/lib/billing/require-subscription";
import type { SubscriptionStatus } from "@/types/billing";
import { displayNameFromEmail, initialFromEmail } from "@/lib/admin/team-chat-channels";
import { notifyBetaLoungeDmRecipient, senderDisplayName } from "@/lib/chat/inbox-notify";
import { handlesForMember, type MentionMember } from "@/lib/chat/mentions";
import { ChatMessageValidationError, sanitizeChatMessageBody } from "@/lib/chat/message-security";
import { recordChatMentions } from "@/lib/db/chat-social";
import {
  fetchChannelFeed,
  formatLoungeDbError,
  listBetaLoungeReplies,
  listBetaLoungeThreads,
  publicLoungeMessage,
  titleFromMessage,
  type LoungeFeedMessage,
} from "@/lib/db/beta-lounge";

export type BetaLoungeCustomChannel = {
  slug: string;
  label: string;
  description: string;
  created_by_email: string;
  created_at: string;
};

export type BetaLoungeDmThread = {
  id: string;
  peer_email: string;
  peer_name: string;
  last_message_at: string | null;
  last_preview: string | null;
};

export type BetaLoungeInboxItem = {
  id: string;
  feed_key: string;
  channel_label: string;
  thread_id: string;
  author_name: string;
  body: string;
  created_at: string;
};

export type BetaLoungeMember = {
  email: string;
  name: string;
  group: "team" | "beta";
};

/** Client-safe roster row — peer emails redacted except brand team contact. */
export type PublicBetaLoungeMember = {
  peer_key: string;
  name: string;
  group: "team" | "beta";
  handles: string[];
  /** Only for the shared brand inbox (admin@tryesi.com). */
  email?: string;
};

function isMissingTable(message: string): boolean {
  return /beta_lounge|esi_team|relation|does not exist|could not find the table/i.test(message);
}

function orderedEmails(a: string, b: string): [string, string] {
  const x = a.trim().toLowerCase();
  const y = b.trim().toLowerCase();
  return x < y ? [x, y] : [y, x];
}

type DmMessageRow = {
  id: string;
  thread_id: string;
  author_user_id: string;
  author_email: string;
  body: string;
  parent_id: string | null;
  is_staff: boolean;
  created_at: string;
};

function mapDmRow(raw: Record<string, unknown>): DmMessageRow {
  return {
    id: String(raw.id),
    thread_id: String(raw.thread_id),
    author_user_id: String(raw.author_user_id),
    author_email: String(raw.author_email),
    body: decryptDmBody(String(raw.body)),
    parent_id: raw.parent_id ? String(raw.parent_id) : null,
    is_staff: Boolean(raw.is_staff),
    created_at: String(raw.created_at),
  };
}

export async function listBetaCustomChannels(): Promise<BetaLoungeCustomChannel[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data, error } = await admin
    .from("beta_lounge_custom_channels")
    .select("*")
    .order("created_at", { ascending: true });

  if (error) {
    if (isMissingTable(error.message)) return [];
    throw new Error(formatLoungeDbError(error));
  }

  return (data ?? []).map((row) => ({
    slug: String(row.slug),
    label: String(row.label),
    description: String(row.description ?? ""),
    created_by_email: String(row.created_by_email),
    created_at: String(row.created_at),
  }));
}

export async function createBetaCustomChannel(input: {
  label: string;
  description?: string;
  created_by_email: string;
}): Promise<BetaLoungeCustomChannel> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const label = input.label.trim().slice(0, 64);
  if (label.length < 2) throw new Error("Channel name is too short");

  let slug = slugifyChannelLabel(label);
  if (slug.length < 2) throw new Error("Invalid channel name");

  const existing = await listBetaCustomChannels();
  const taken = new Set(existing.map((c) => c.slug));
  let candidate = slug;
  let n = 2;
  while (taken.has(candidate)) {
    candidate = `${slug}-${n}`;
    n += 1;
  }
  slug = candidate;

  const { data, error } = await admin
    .from("beta_lounge_custom_channels")
    .insert({
      slug,
      label,
      description: (input.description ?? "").trim().slice(0, 200),
      created_by_email: input.created_by_email.trim().toLowerCase(),
    })
    .select("*")
    .single();

  if (error) throw new Error(formatLoungeDbError(error));

  return {
    slug: String(data.slug),
    label: String(data.label),
    description: String(data.description ?? ""),
    created_by_email: String(data.created_by_email),
    created_at: String(data.created_at),
  };
}

async function customChannelExists(slug: string): Promise<boolean> {
  const channels = await listBetaCustomChannels();
  return channels.some((c) => c.slug === slug);
}

export async function assertBetaLoungeFeedAccess(feedKey: string, userEmail: string): Promise<void> {
  const email = userEmail.trim().toLowerCase();

  if (isBetaLoungeKind(feedKey)) return;

  const customSlug = parseCustomSlug(feedKey);
  if (customSlug) {
    if (!(await customChannelExists(customSlug))) throw new Error("Channel not found");
    return;
  }

  const threadId = parseDmThreadId(feedKey);
  if (!threadId) throw new Error("Invalid conversation");

  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { data, error } = await admin
    .from("beta_lounge_dm_threads")
    .select("email_a, email_b")
    .eq("id", threadId)
    .maybeSingle();

  if (error) {
    if (isMissingTable(error.message)) throw new Error(formatLoungeDbError(error));
    throw new Error(error.message);
  }
  if (!data) throw new Error("Conversation not found");
  const a = String(data.email_a);
  const b = String(data.email_b);
  if (email !== a && email !== b) throw new Error("Not a participant in this DM");
}

async function isBetaPeerEmail(email: string): Promise<boolean> {
  if (await isEmailAdmin(email)) return true;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return false;

  const normalized = email.trim().toLowerCase();

  const { data: threadHit } = await admin
    .from("beta_lounge_threads")
    .select("id")
    .eq("author_email", normalized)
    .limit(1)
    .maybeSingle();
  if (threadHit) return true;

  const { data: replyHit } = await admin
    .from("beta_lounge_replies")
    .select("id")
    .eq("author_email", normalized)
    .limit(1)
    .maybeSingle();
  if (replyHit) return true;

  const { data: subs } = await admin
    .from("user_subscriptions")
    .select("user_id, status, stripe_subscription_id, current_period_end")
    .limit(500);

  for (const row of subs ?? []) {
    if (
      !isSubscriptionRowActive({
        status: String(row.status) as SubscriptionStatus,
        stripe_subscription_id: (row.stripe_subscription_id as string | null) ?? null,
        current_period_end: (row.current_period_end as string | null) ?? null,
      })
    ) {
      continue;
    }
    const { data: userData, error } = await admin.auth.admin.getUserById(String(row.user_id));
    if (error) continue;
    if (userData.user?.email?.trim().toLowerCase() === normalized) return true;
  }

  return false;
}

export async function getOrCreateBetaDmThread(
  userEmail: string,
  peerEmail: string
): Promise<{ id: string; peer_email: string; peer_name: string }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const me = userEmail.trim().toLowerCase();
  const peer = peerEmail.trim().toLowerCase();
  if (me === peer) throw new Error("Cannot DM yourself");
  if (!peer.includes("@")) throw new Error("Invalid email");

  const roster = await fetchBetaLoungeRoster(me);
  const allowed = new Set([...roster.team, ...roster.beta].map((m) => m.email));
  if (!allowed.has(peer)) {
    throw new Error("Can only message Esi team or beta program members");
  }

  if (!(await isBetaPeerEmail(me))) {
    throw new Error("Active beta membership required");
  }

  const [email_a, email_b] = orderedEmails(me, peer);

  const { data: existing, error: selectError } = await admin
    .from("beta_lounge_dm_threads")
    .select("id")
    .eq("email_a", email_a)
    .eq("email_b", email_b)
    .maybeSingle();

  if (selectError) {
    if (isMissingTable(selectError.message)) throw new Error(formatLoungeDbError(selectError));
    throw new Error(selectError.message);
  }

  if (existing?.id) {
    return { id: String(existing.id), peer_email: peer, peer_name: displayNameFromEmail(peer) };
  }

  const { data, error } = await admin
    .from("beta_lounge_dm_threads")
    .insert({ email_a, email_b })
    .select("id")
    .single();

  if (error) throw new Error(formatLoungeDbError(error));
  return { id: String(data.id), peer_email: peer, peer_name: displayNameFromEmail(peer) };
}

export async function listBetaDmThreadsForUser(userEmail: string): Promise<BetaLoungeDmThread[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const me = userEmail.trim().toLowerCase();
  const { data, error } = await admin
    .from("beta_lounge_dm_threads")
    .select("id, email_a, email_b, created_at")
    .or(`email_a.eq.${me},email_b.eq.${me}`)
    .order("created_at", { ascending: false });

  if (error) {
    if (isMissingTable(error.message)) return [];
    throw new Error(error.message);
  }

  const threads: BetaLoungeDmThread[] = [];
  for (const row of data ?? []) {
    const a = String(row.email_a);
    const b = String(row.email_b);
    const peer = a === me ? b : a;
    const messages = await listBetaDmMessages({ threadId: String(row.id), limit: 1 });
    const last = messages[messages.length - 1];
    threads.push({
      id: String(row.id),
      peer_email: peer,
      peer_name: displayNameFromEmail(peer),
      last_message_at: last?.created_at ?? String(row.created_at),
      last_preview: last?.body.slice(0, 80) ?? null,
    });
  }

  return threads.sort((x, y) => (y.last_message_at ?? "").localeCompare(x.last_message_at ?? ""));
}

async function listBetaDmMessages(params: {
  threadId: string;
  since?: string;
  limit?: number;
}): Promise<DmMessageRow[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  let query = admin
    .from("beta_lounge_dm_messages")
    .select("*")
    .eq("thread_id", params.threadId)
    .order("created_at", { ascending: true })
    .limit(Math.min(params.limit ?? 200, 400));

  if (params.since) query = query.gt("created_at", params.since);

  const { data, error } = await query;
  if (error) {
    if (isMissingTable(error.message)) return [];
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => mapDmRow(row as Record<string, unknown>));
}

async function fetchDmFeed(threadId: string, since?: string): Promise<LoungeFeedMessage[]> {
  const rows = await listBetaDmMessages({ threadId, since, limit: since ? 100 : 200 });
  const tops = rows.filter((r) => !r.parent_id);
  const repliesByParent = new Map<string, DmMessageRow[]>();

  for (const row of rows) {
    if (!row.parent_id) continue;
    const list = repliesByParent.get(row.parent_id) ?? [];
    list.push(row);
    repliesByParent.set(row.parent_id, list);
  }

  const messages: LoungeFeedMessage[] = [];

  for (const top of tops) {
    if (since && top.created_at <= since) {
      for (const reply of repliesByParent.get(top.id) ?? []) {
        if (reply.created_at > since) {
          messages.push({
            id: reply.id,
            type: "reply",
            thread_id: top.id,
            author_user_id: reply.author_user_id,
            author_email: reply.author_email,
            author_name: reply.is_staff ? "Esi team" : displayNameFromEmail(reply.author_email),
            author_initial: reply.is_staff ? "E" : initialFromEmail(reply.author_email),
            body: reply.body,
            is_staff: reply.is_staff,
            created_at: reply.created_at,
          });
        }
      }
      continue;
    }

    const replies = repliesByParent.get(top.id) ?? [];
    messages.push({
      id: top.id,
      type: "thread",
      thread_id: top.id,
      author_user_id: top.author_user_id,
      author_email: top.author_email,
      author_name: top.is_staff ? "Esi team" : displayNameFromEmail(top.author_email),
      author_initial: top.is_staff ? "E" : initialFromEmail(top.author_email),
      body: top.body,
      is_staff: top.is_staff,
      created_at: top.created_at,
      reply_count: replies.length,
    });

    for (const reply of replies) {
      if (since && reply.created_at <= since) continue;
      messages.push({
        id: reply.id,
        type: "reply",
        thread_id: top.id,
        author_user_id: reply.author_user_id,
        author_email: reply.author_email,
        author_name: reply.is_staff ? "Esi team" : displayNameFromEmail(reply.author_email),
        author_initial: reply.is_staff ? "E" : initialFromEmail(reply.author_email),
        body: reply.body,
        is_staff: reply.is_staff,
        created_at: reply.created_at,
      });
    }
  }

  return messages.sort((a, b) => a.created_at.localeCompare(b.created_at));
}

async function withLoungeFeedAttachments(
  messages: LoungeFeedMessage[],
): Promise<LoungeFeedMessage[]> {
  if (!messages.length) return messages;
  const { listLoungeAttachmentsForMessages } = await import("@/lib/db/beta-lounge-attachments");
  const byId = await listLoungeAttachmentsForMessages(
    messages.map((m) => m.id),
    { withUrls: true },
  );
  return messages.map((m) => {
    const attachments = byId.get(m.id);
    if (!attachments?.length) return m;
    return {
      ...m,
      attachments: attachments.map((a) => ({
        id: a.id,
        content_type: a.content_type,
        byte_size: a.byte_size,
        original_filename: a.original_filename,
        view_url: a.view_url ?? null,
      })),
    };
  });
}

export async function fetchBetaLoungeFeed(
  feedKey: string,
  since?: string,
  options?: { includeAuthorEmail?: boolean }
): Promise<LoungeFeedMessage[]> {
  let messages: LoungeFeedMessage[];

  if (isBetaLoungeKind(feedKey)) {
    messages = await fetchChannelFeed(feedKey, since);
  } else {
    const customSlug = parseCustomSlug(feedKey);
    if (customSlug) {
      messages = await fetchChannelFeed(customChannelKey(customSlug) as never, since);
    } else {
      const threadId = parseDmThreadId(feedKey);
      if (threadId) {
        messages = await fetchDmFeed(threadId, since);
      } else {
        throw new Error("Invalid feed");
      }
    }
  }

  messages = await withLoungeFeedAttachments(messages);

  if (options?.includeAuthorEmail) return messages;
  return messages.map((m) => publicLoungeMessage(m) as LoungeFeedMessage);
}

export async function fetchBetaLoungeInbox(userEmail: string, limit = 40): Promise<BetaLoungeInboxItem[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const me = userEmail.trim().toLowerCase();
  const items: BetaLoungeInboxItem[] = [];
  const seen = new Set<string>();

  function push(item: BetaLoungeInboxItem) {
    if (seen.has(item.id)) return;
    seen.add(item.id);
    items.push(item);
  }

  function channelLabelForKind(kind: string): string {
    const ch = channelForKind(kind);
    if (ch) return `#${ch.label}`;
    if (kind.startsWith("custom:")) return `#${kind.slice(7)}`;
    if (kind.startsWith("dm:")) return "Direct message";
    return `#${kind}`;
  }

  const threads = await listBetaLoungeThreads({ limit: 150 });
  const myThreadIds = new Set<string>();

  for (const thread of threads) {
    if (thread.author_email !== me) continue;
    myThreadIds.add(thread.id);
    const replies = await listBetaLoungeReplies(thread.id);
    for (const reply of replies) {
      if (reply.author_email === me) continue;
      push({
        id: reply.id,
        feed_key: thread.kind,
        channel_label: channelLabelForKind(thread.kind),
        thread_id: thread.id,
        author_name: senderDisplayName(reply.author_email, reply.is_staff),
        body: reply.body,
        created_at: reply.created_at,
      });
    }
  }

  const { data: myReplies, error: myRepliesError } = await admin
    .from("beta_lounge_replies")
    .select("thread_id")
    .eq("author_email", me)
    .limit(200);

  if (myRepliesError && !isMissingTable(myRepliesError.message)) throw new Error(myRepliesError.message);

  const participatedIds = new Set<string>();
  for (const row of myReplies ?? []) {
    const threadId = String(row.thread_id);
    if (!myThreadIds.has(threadId)) participatedIds.add(threadId);
  }

  for (const threadId of participatedIds) {
    const cached = threads.find((t) => t.id === threadId);
    const thread =
      cached ??
      (await (async () => {
        const { getBetaLoungeThread } = await import("@/lib/db/beta-lounge");
        return getBetaLoungeThread(threadId);
      })());
    if (!thread) continue;

    const replies = await listBetaLoungeReplies(threadId);
    for (const reply of replies) {
      if (reply.author_email === me) continue;
      push({
        id: reply.id,
        feed_key: thread.kind,
        channel_label: channelLabelForKind(thread.kind),
        thread_id: threadId,
        author_name: senderDisplayName(reply.author_email, reply.is_staff),
        body: reply.body,
        created_at: reply.created_at,
      });
    }
  }

  const { data: dmThreads, error: dmError } = await admin
    .from("beta_lounge_dm_threads")
    .select("id, email_a, email_b")
    .or(`email_a.eq.${me},email_b.eq.${me}`);

  if (dmError && !isMissingTable(dmError.message)) throw new Error(dmError.message);

  for (const row of dmThreads ?? []) {
    const threadId = String(row.id);
    const peer =
      String(row.email_a) === me ? String(row.email_b) : String(row.email_a);
    const messages = await listBetaDmMessages({ threadId, limit: 200 });

    for (const msg of messages) {
      if (msg.author_email === me) continue;
      push({
        id: msg.id,
        feed_key: dmFeedKey(threadId),
        channel_label: `@${displayNameFromEmail(peer)}`,
        thread_id: msg.parent_id ?? msg.id,
        author_name: senderDisplayName(msg.author_email, msg.is_staff),
        body: msg.body,
        created_at: msg.created_at,
      });
    }
  }

  return items
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, limit);
}

export async function createBetaLoungeFeedMessage(input: {
  feed_key: string;
  author_user_id: string;
  author_email: string;
  body: string;
  is_staff: boolean;
  parent_id?: string | null;
  title?: string;
  media?: Array<{
    storage_path: string;
    content_type: string;
    byte_size: number;
    original_filename?: string | null;
  }>;
}): Promise<{ id: string; type: "thread" | "message" }> {
  await assertBetaLoungeFeedAccess(input.feed_key, input.author_email);
  const media = input.media ?? [];
  if (!input.body.trim() && media.length === 0) {
    throw new ChatMessageValidationError("Message cannot be empty");
  }
  const body = sanitizeChatMessageBody(input.body, 4000, { allowEmpty: media.length > 0 });
  const notifyBody = body || (media.length ? "Shared media" : "");

  async function recordMentions(messageId: string) {
    if (!body) return;
    const roster = await betaMentionRoster(input.author_email);
    await recordChatMentions({
      surface: "beta_lounge",
      message_id: messageId,
      feed_key: input.feed_key,
      author_email: input.author_email,
      body,
      roster,
      is_staff: input.is_staff,
    });
  }

  async function attachMedia(messageId: string, messageKind: "thread" | "reply" | "dm") {
    if (!media.length) return;
    const { attachLoungeMessageMedia } = await import("@/lib/db/beta-lounge-attachments");
    await attachLoungeMessageMedia({
      messageId,
      messageKind,
      uploaderUserId: input.author_user_id,
      uploaderEmail: input.author_email,
      media,
    });
  }

  const threadId = parseDmThreadId(input.feed_key);
  if (threadId) {
    const admin = createSupabaseServiceRoleClient();
    if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

    if (input.parent_id) {
      const { data: parent, error: parentError } = await admin
        .from("beta_lounge_dm_messages")
        .select("id, thread_id, parent_id")
        .eq("id", input.parent_id)
        .maybeSingle();

      if (parentError) throw new Error(parentError.message);
      if (!parent) throw new Error("Thread not found");
      if (parent.parent_id) throw new Error("Cannot reply to a reply");
      if (String(parent.thread_id) !== threadId) throw new Error("Thread mismatch");
    }

    const { data, error } = await admin
      .from("beta_lounge_dm_messages")
      .insert({
        thread_id: threadId,
        author_user_id: input.author_user_id,
        author_email: input.author_email.trim().toLowerCase(),
        body: encryptDmBody(body || " "),
        parent_id: input.parent_id ?? null,
        is_staff: input.is_staff,
      })
      .select("id")
      .single();

    if (error) throw new Error(formatLoungeDbError(error));

    const { data: dmRow } = await admin
      .from("beta_lounge_dm_threads")
      .select("email_a, email_b")
      .eq("id", threadId)
      .maybeSingle();

    if (dmRow) {
      const a = String(dmRow.email_a);
      const b = String(dmRow.email_b);
      const peer = a === input.author_email.trim().toLowerCase() ? b : a;
      void notifyBetaLoungeDmRecipient({
        dm_thread_id: threadId,
        sender_email: input.author_email,
        sender_name: senderDisplayName(input.author_email, input.is_staff),
        body: notifyBody,
        peer_email: peer,
        is_reply: Boolean(input.parent_id),
      });
    }

    const result = { id: String(data.id), type: input.parent_id ? ("message" as const) : ("thread" as const) };
    await attachMedia(result.id, "dm");
    await recordMentions(result.id);
    return result;
  }

  if (input.parent_id) {
    const { createBetaLoungeReply } = await import("@/lib/db/beta-lounge");
    const reply = await createBetaLoungeReply({
      thread_id: input.parent_id,
      author_user_id: input.author_user_id,
      author_email: input.author_email,
      body: body || " ",
      is_staff: input.is_staff,
    });
    await attachMedia(reply.id, "reply");
    await recordMentions(reply.id);
    return { id: reply.id, type: "message" };
  }

  const kind = isBetaLoungeKind(input.feed_key)
    ? input.feed_key
    : parseCustomSlug(input.feed_key)
      ? input.feed_key
      : null;

  if (!kind) throw new Error("Invalid channel");

  const { createBetaLoungeThread, titleFromMessage } = await import("@/lib/db/beta-lounge");
  const thread = await createBetaLoungeThread({
    author_user_id: input.author_user_id,
    author_email: input.author_email,
    kind: kind as never,
    title: input.title ?? titleFromMessage(body, media.length > 0),
    body: body || " ",
  });
  await attachMedia(thread.id, "thread");
  await recordMentions(thread.id);
  return { id: thread.id, type: "thread" };
}

export async function updateBetaLoungeFeedMessage(input: {
  feed_key: string;
  message_id: string;
  author_user_id: string;
  author_email: string;
  body: string;
}): Promise<void> {
  await assertBetaLoungeFeedAccess(input.feed_key, input.author_email);
  const body = sanitizeChatMessageBody(input.body, 4000);
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const dmThreadId = parseDmThreadId(input.feed_key);
  if (dmThreadId) {
    const { data, error } = await admin
      .from("beta_lounge_dm_messages")
      .update({ body: encryptDmBody(body) })
      .eq("id", input.message_id)
      .eq("thread_id", dmThreadId)
      .eq("author_user_id", input.author_user_id)
      .select("id")
      .maybeSingle();
    if (error) throw new Error(formatLoungeDbError(error));
    if (!data) throw new Error("You can only edit your own messages");
    return;
  }

  const { data: reply, error: replyError } = await admin
    .from("beta_lounge_replies")
    .update({ body: encryptDmBody(body) })
    .eq("id", input.message_id)
    .eq("author_user_id", input.author_user_id)
    .select("id")
    .maybeSingle();
  if (replyError) throw new Error(formatLoungeDbError(replyError));
  if (reply) return;

  const { data: thread, error: threadError } = await admin
    .from("beta_lounge_threads")
    .update({
      body: encryptDmBody(body),
      title: titleFromMessage(body),
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.message_id)
    .eq("author_user_id", input.author_user_id)
    .select("id")
    .maybeSingle();
  if (threadError) throw new Error(formatLoungeDbError(threadError));
  if (!thread) throw new Error("You can only edit your own messages");
}

async function betaMentionRoster(authorEmail: string): Promise<MentionMember[]> {
  const { team, beta } = await fetchBetaLoungeRoster(authorEmail);
  return [...team, ...beta].map((m) => ({ email: m.email, name: m.name }));
}

export async function fetchBetaLoungeRoster(currentEmail: string): Promise<{
  team: BetaLoungeMember[];
  beta: BetaLoungeMember[];
}> {
  const me = currentEmail.trim().toLowerCase();
  // Never expose personal admin addresses to members — single shared team contact.
  const team: BetaLoungeMember[] = [
    { email: "admin@tryesi.com", name: "Esi team", group: "team" },
  ];

  const adminEmails = new Set(
    (await fetchTeamAdminRoster()).map((r) => r.email.trim().toLowerCase())
  );
  adminEmails.add("admin@tryesi.com");

  const admin = createSupabaseServiceRoleClient();
  const emails = new Set<string>();

  if (admin) {
    const { data: threads } = await admin.from("beta_lounge_threads").select("author_email");
    for (const row of threads ?? []) emails.add(String(row.author_email).toLowerCase());

    const { data: replies } = await admin.from("beta_lounge_replies").select("author_email");
    for (const row of replies ?? []) emails.add(String(row.author_email).toLowerCase());

    const { data: subs } = await admin
      .from("user_subscriptions")
      .select("user_id, status, stripe_subscription_id, current_period_end")
      .limit(500);
    for (const row of subs ?? []) {
      if (
        !isSubscriptionRowActive({
          status: String(row.status) as SubscriptionStatus,
          stripe_subscription_id: (row.stripe_subscription_id as string | null) ?? null,
          current_period_end: (row.current_period_end as string | null) ?? null,
        })
      ) {
        continue;
      }
      const { data: userData } = await admin.auth.admin.getUserById(String(row.user_id));
      const email = userData.user?.email?.trim().toLowerCase();
      if (email) emails.add(email);
    }
  }

  const beta = [...emails]
    .filter((e) => e !== me && !adminEmails.has(e))
    .sort()
    .map((email) => ({
      email,
      name: displayNameFromEmail(email),
      group: "beta" as const,
    }));

  return { team, beta };
}

export function toPublicBetaLoungeRoster(roster: {
  team: BetaLoungeMember[];
  beta: BetaLoungeMember[];
}): { team: PublicBetaLoungeMember[]; beta: PublicBetaLoungeMember[] } {
  const mapMember = (m: BetaLoungeMember): PublicBetaLoungeMember => {
    const row: PublicBetaLoungeMember = {
      peer_key: loungePeerKey(m.email),
      name: m.name,
      group: m.group,
      handles: handlesForMember(m.email, m.name),
    };
    // Brand team contact is intentional public; peer emails are not.
    if (m.group === "team" && m.email === "admin@tryesi.com") {
      row.email = m.email;
    }
    return row;
  };
  return {
    team: roster.team.map(mapMember),
    beta: roster.beta.map(mapMember),
  };
}

/** Resolve a client peer_key (or legacy peer_email) against the caller's roster. */
export async function resolveBetaLoungePeer(
  me: string,
  input: { peer_key?: string; peer_email?: string },
): Promise<string | null> {
  const roster = await fetchBetaLoungeRoster(me);
  const candidates = [...roster.team, ...roster.beta].map((m) => m.email);
  if (input.peer_key?.trim()) {
    return resolveLoungePeerKey(input.peer_key, candidates);
  }
  const email = input.peer_email?.trim().toLowerCase() ?? "";
  if (!email) return null;
  // Only allow known roster emails (or brand team).
  if (candidates.includes(email)) return email;
  return null;
}

export function publicDmThread(thread: {
  id: string;
  peer_email: string;
  peer_name: string;
  last_preview?: string | null;
}): {
  id: string;
  peer_key: string;
  peer_name: string;
  last_preview: string | null;
} {
  return {
    id: thread.id,
    peer_key: loungePeerKey(thread.peer_email),
    peer_name: thread.peer_name,
    last_preview: thread.last_preview ?? null,
  };
}

export function feedKeyLabel(feedKey: string, customChannels: BetaLoungeCustomChannel[]): string {
  if (feedKey.startsWith("dm:")) return "Direct message";
  const customSlug = parseCustomSlug(feedKey);
  if (customSlug) {
    const ch = customChannels.find((c) => c.slug === customSlug);
    return ch?.label ?? customSlug;
  }
  const ch = channelForKind(feedKey);
  return ch?.label ?? feedKey;
}
