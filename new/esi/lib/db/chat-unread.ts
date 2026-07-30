import { BETA_LOUNGE_KINDS } from "@/lib/beta/lounge-kinds";
import { dmFeedKey } from "@/lib/beta/lounge-feed-keys";
import { TEAM_CHAT_CHANNELS } from "@/lib/admin/team-chat-channels";
import {
  fetchBetaLoungeFeed,
  fetchBetaLoungeInbox,
  listBetaCustomChannels,
  listBetaDmThreadsForUser,
} from "@/lib/db/beta-lounge-chat";
import {
  fetchTeamChatFeed,
  fetchTeamChatInbox,
  listDmThreadsForUser,
  listTeamCustomChannels,
} from "@/lib/db/team-chat";
import {
  getReadCursor,
  INBOX_CURSOR_KEY,
  listMentionsForUser,
  type ChatSurface,
  type UnreadSummary,
} from "@/lib/db/chat-social";

export const MENTIONS_CURSOR_KEY = "__mentions__";

function countAfterCursor(
  messages: { author_email?: string; created_at: string }[],
  me: string,
  cursor: string | null
): number {
  return messages.filter((m) => {
    if (m.author_email?.trim().toLowerCase() === me) return false;
    if (!cursor) return true;
    return m.created_at > cursor;
  }).length;
}

async function unreadForFeed(
  surface: ChatSurface,
  userEmail: string,
  feedKey: string,
  fetchFeed: (key: string) => Promise<{ author_email?: string; created_at: string }[]>
): Promise<number> {
  const me = userEmail.trim().toLowerCase();
  const cursor = await getReadCursor(surface, me, feedKey);
  const messages = await fetchFeed(feedKey);
  return countAfterCursor(messages, me, cursor);
}

export async function getBetaLoungeUnreadSummary(userEmail: string): Promise<UnreadSummary> {
  const me = userEmail.trim().toLowerCase();
  const surface: ChatSurface = "beta_lounge";
  const by_feed: Record<string, number> = {};

  for (const kind of BETA_LOUNGE_KINDS) {
    const n = await unreadForFeed(surface, me, kind, (k) =>
      fetchBetaLoungeFeed(k, undefined, { includeAuthorEmail: true })
    );
    if (n > 0) by_feed[kind] = n;
  }

  const custom = await listBetaCustomChannels();
  for (const ch of custom) {
    const key = `custom:${ch.slug}`;
    const n = await unreadForFeed(surface, me, key, (k) =>
      fetchBetaLoungeFeed(k, undefined, { includeAuthorEmail: true })
    );
    if (n > 0) by_feed[key] = n;
  }

  const dms = await listBetaDmThreadsForUser(me);
  for (const dm of dms) {
    const key = dmFeedKey(dm.id);
    const n = await unreadForFeed(surface, me, key, (k) =>
      fetchBetaLoungeFeed(k, undefined, { includeAuthorEmail: true })
    );
    if (n > 0) by_feed[key] = n;
  }

  const inboxCursor = await getReadCursor(surface, me, INBOX_CURSOR_KEY);
  const inboxItems = await fetchBetaLoungeInbox(me);
  const inbox_unread = inboxItems.filter((i) => !inboxCursor || i.created_at > inboxCursor).length;

  const mentionCursor = await getReadCursor(surface, me, MENTIONS_CURSOR_KEY);
  const mentions = await listMentionsForUser(surface, me);
  const mentions_unread = mentions.filter((m) => !mentionCursor || m.created_at > mentionCursor).length;

  const feedTotal = Object.values(by_feed).reduce((a, b) => a + b, 0);
  return {
    total: feedTotal + inbox_unread + mentions_unread,
    inbox_unread,
    mentions_unread,
    by_feed,
  };
}

export async function getTeamChatUnreadSummary(userEmail: string): Promise<UnreadSummary> {
  const me = userEmail.trim().toLowerCase();
  const surface: ChatSurface = "team_chat";
  const by_feed: Record<string, number> = {};

  for (const ch of TEAM_CHAT_CHANNELS) {
    const n = await unreadForFeed(surface, me, ch.id, (k) => fetchTeamChatFeed(k as never));
    if (n > 0) by_feed[ch.id] = n;
  }

  const custom = await listTeamCustomChannels();
  for (const ch of custom) {
    const key = `custom:${ch.slug}`;
    const n = await unreadForFeed(surface, me, key, (k) => fetchTeamChatFeed(k as never));
    if (n > 0) by_feed[key] = n;
  }

  const dms = await listDmThreadsForUser(me);
  for (const dm of dms) {
    const key = dmFeedKey(dm.id);
    const n = await unreadForFeed(surface, me, key, (k) => fetchTeamChatFeed(k as never));
    if (n > 0) by_feed[key] = n;
  }

  const inboxCursor = await getReadCursor(surface, me, INBOX_CURSOR_KEY);
  const inboxItems = await fetchTeamChatInbox(me);
  const inbox_unread = inboxItems.filter((i) => !inboxCursor || i.created_at > inboxCursor).length;

  const mentionCursor = await getReadCursor(surface, me, MENTIONS_CURSOR_KEY);
  const mentions = await listMentionsForUser(surface, me);
  const mentions_unread = mentions.filter((m) => !mentionCursor || m.created_at > mentionCursor).length;

  const feedTotal = Object.values(by_feed).reduce((a, b) => a + b, 0);
  return {
    total: feedTotal + inbox_unread + mentions_unread,
    inbox_unread,
    mentions_unread,
    by_feed,
  };
}
