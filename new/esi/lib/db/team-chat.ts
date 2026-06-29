import type { TeamChatChannelId } from "@/lib/admin/team-chat-channels";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export type TeamChatMessageRow = {
  id: string;
  channel: TeamChatChannelId;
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
  author_user_id: string;
  author_email: string;
  author_name: string;
  author_initial: string;
  body: string;
  created_at: string;
  reply_count?: number;
};

export const TEAM_CHAT_MIGRATION_HINT =
  "Team chat tables are missing. Apply migration 20260631180000_team_chat.sql in Supabase.";

function isMissingTable(message: string): boolean {
  return /esi_team_chat_messages|relation|does not exist|could not find the table/i.test(message);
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

function displayNameFromEmail(email: string): string {
  const local = email.split("@")[0] ?? "team";
  return local.replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function initialFromEmail(email: string): string {
  const local = email.split("@")[0] ?? "?";
  return local.charAt(0).toUpperCase();
}

function mapRow(raw: Record<string, unknown>): TeamChatMessageRow {
  return {
    id: String(raw.id),
    channel: String(raw.channel) as TeamChatChannelId,
    author_user_id: String(raw.author_user_id),
    author_email: String(raw.author_email),
    body: String(raw.body),
    parent_id: raw.parent_id ? String(raw.parent_id) : null,
    created_at: String(raw.created_at),
  };
}

export async function listTeamChatMessages(params: {
  channel: TeamChatChannelId;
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

export async function fetchTeamChatFeed(
  channel: TeamChatChannelId,
  since?: string
): Promise<TeamChatFeedMessage[]> {
  const rows = await listTeamChatMessages({ channel, since, limit: since ? 100 : 200 });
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
            author_user_id: reply.author_user_id,
            author_email: reply.author_email,
            author_name: displayNameFromEmail(reply.author_email),
            author_initial: initialFromEmail(reply.author_email),
            body: reply.body,
            created_at: reply.created_at,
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
      author_user_id: top.author_user_id,
      author_email: top.author_email,
      author_name: displayNameFromEmail(top.author_email),
      author_initial: initialFromEmail(top.author_email),
      body: top.body,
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
        author_name: displayNameFromEmail(reply.author_email),
        author_initial: initialFromEmail(reply.author_email),
        body: reply.body,
        created_at: reply.created_at,
      });
    }
  }

  return messages.sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export async function createTeamChatMessage(input: {
  channel: TeamChatChannelId;
  author_user_id: string;
  author_email: string;
  body: string;
  parent_id?: string | null;
}): Promise<TeamChatMessageRow> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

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
      body: input.body.trim().slice(0, 8000),
      parent_id: input.parent_id ?? null,
    })
    .select("*")
    .single();

  if (error) throw new Error(formatTeamChatDbError(error));
  return mapRow(data as Record<string, unknown>);
}
