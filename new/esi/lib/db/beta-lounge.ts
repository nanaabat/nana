import { decryptDmBody, encryptDmBody } from "@/lib/chat/dm-crypto";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { BetaLoungeKind } from "@/lib/beta/lounge-kinds";
import { sendLoungeReplyNotify } from "@/lib/email/send-lounge-reply-notify";
import { isResendConfigured } from "@/lib/email/resend";

export type BetaLoungeThreadRow = {
  id: string;
  author_user_id: string;
  author_email: string;
  kind: BetaLoungeKind;
  title: string;
  body: string;
  status: "open" | "resolved";
  resolved_at: string | null;
  resolved_by: string | null;
  reply_count: number;
  created_at: string;
  updated_at: string;
};

export type BetaLoungeReplyRow = {
  id: string;
  thread_id: string;
  author_user_id: string;
  author_email: string;
  body: string;
  is_staff: boolean;
  created_at: string;
};

function isMissingTable(message: string): boolean {
  return /beta_lounge_threads|beta_lounge_replies|relation|does not exist|could not find the table/i.test(
    message
  );
}

export const BETA_LOUNGE_MIGRATION_HINT =
  "Beta Lounge database tables are missing on esi-test. Apply migration 20260630160000_beta_community.sql in Supabase (SQL editor or supabase db push).";

export function formatLoungeDbError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (isMissingTable(message)) return BETA_LOUNGE_MIGRATION_HINT;
  if (/SUPABASE_SERVICE_ROLE_KEY required/i.test(message)) {
    return "Chat storage is not configured.";
  }
  // Never echo raw DB/schema strings to clients.
  return "Chat is temporarily unavailable. Try again shortly.";
}

export async function getBetaLoungeDbStatus(): Promise<"ready" | "missing" | "unconfigured"> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return "unconfigured";

  const { error } = await admin.from("beta_lounge_threads").select("id").limit(1);
  if (error) {
    if (isMissingTable(error.message)) return "missing";
    throw new Error(error.message);
  }
  return "ready";
}

function mapThread(raw: Record<string, unknown>): BetaLoungeThreadRow {
  return {
    id: String(raw.id),
    author_user_id: String(raw.author_user_id),
    author_email: String(raw.author_email),
    kind: String(raw.kind) as BetaLoungeKind,
    title: String(raw.title),
    body: decryptDmBody(String(raw.body)),
    status: raw.status === "resolved" ? "resolved" : "open",
    resolved_at: raw.resolved_at ? String(raw.resolved_at) : null,
    resolved_by: raw.resolved_by ? String(raw.resolved_by) : null,
    reply_count: Number(raw.reply_count ?? 0),
    created_at: String(raw.created_at),
    updated_at: String(raw.updated_at),
  };
}

function mapReply(raw: Record<string, unknown>): BetaLoungeReplyRow {
  return {
    id: String(raw.id),
    thread_id: String(raw.thread_id),
    author_user_id: String(raw.author_user_id),
    author_email: String(raw.author_email),
    body: decryptDmBody(String(raw.body)),
    is_staff: Boolean(raw.is_staff),
    created_at: String(raw.created_at),
  };
}

function displayNameFromEmail(email: string): string {
  const local = email.split("@")[0] ?? "engineer";
  return local.replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function initialFromEmail(email: string): string {
  const local = email.split("@")[0] ?? "?";
  return local.charAt(0).toUpperCase();
}

export function threadWithDisplayName(thread: BetaLoungeThreadRow) {
  const { author_email: _omit, ...rest } = thread;
  return {
    ...rest,
    author_name: displayNameFromEmail(thread.author_email),
    author_initial: initialFromEmail(thread.author_email),
  };
}

export function replyWithDisplayName(reply: BetaLoungeReplyRow) {
  const { author_email: _omit, ...rest } = reply;
  return {
    ...rest,
    author_name: reply.is_staff ? "Esi team" : displayNameFromEmail(reply.author_email),
    author_initial: reply.is_staff ? "E" : initialFromEmail(reply.author_email),
  };
}

export async function listBetaLoungeThreads(params?: {
  kind?: string;
  status?: "open" | "resolved";
  limit?: number;
}): Promise<BetaLoungeThreadRow[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  let query = admin
    .from("beta_lounge_threads")
    .select("*")
    .order("updated_at", { ascending: false })
    .limit(Math.min(params?.limit ?? 50, 100));

  if (params?.kind) query = query.eq("kind", params.kind);
  if (params?.status) query = query.eq("status", params.status);

  const { data, error } = await query;
  if (error) {
    if (isMissingTable(error.message)) return [];
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => mapThread(row as Record<string, unknown>));
}

export async function getBetaLoungeThread(id: string): Promise<BetaLoungeThreadRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const { data, error } = await admin
    .from("beta_lounge_threads")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    if (isMissingTable(error.message)) return null;
    throw new Error(error.message);
  }

  return data ? mapThread(data as Record<string, unknown>) : null;
}

export async function createBetaLoungeThread(input: {
  author_user_id: string;
  author_email: string;
  kind: string;
  title: string;
  body: string;
}): Promise<BetaLoungeThreadRow> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { data, error } = await admin
    .from("beta_lounge_threads")
    .insert({
      author_user_id: input.author_user_id,
      author_email: input.author_email.trim().toLowerCase(),
      kind: input.kind,
      title: input.title.trim().slice(0, 200),
      body: encryptDmBody(input.body.trim().slice(0, 8000)),
      status: "open",
    })
    .select("*")
    .single();

  if (error) throw new Error(formatLoungeDbError(error));
  return mapThread(data as Record<string, unknown>);
}

export async function listBetaLoungeReplies(threadId: string): Promise<BetaLoungeReplyRow[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data, error } = await admin
    .from("beta_lounge_replies")
    .select("*")
    .eq("thread_id", threadId)
    .order("created_at", { ascending: true });

  if (error) {
    if (isMissingTable(error.message)) return [];
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => mapReply(row as Record<string, unknown>));
}

export async function createBetaLoungeReply(input: {
  thread_id: string;
  author_user_id: string;
  author_email: string;
  body: string;
  is_staff: boolean;
}): Promise<BetaLoungeReplyRow> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { data, error } = await admin
    .from("beta_lounge_replies")
    .insert({
      thread_id: input.thread_id,
      author_user_id: input.author_user_id,
      author_email: input.author_email.trim().toLowerCase(),
      body: encryptDmBody(input.body.trim().slice(0, 4000)),
      is_staff: input.is_staff,
    })
    .select("*")
    .single();

  if (error) throw new Error(formatLoungeDbError(error));

  const thread = await getBetaLoungeThread(input.thread_id);
  if (thread) {
    await admin
      .from("beta_lounge_threads")
      .update({
        reply_count: thread.reply_count + 1,
        updated_at: new Date().toISOString(),
      })
      .eq("id", input.thread_id);

    const replierEmail = input.author_email.trim().toLowerCase();
    const authorEmail = thread.author_email.trim().toLowerCase();
    if (
      isResendConfigured() &&
      authorEmail &&
      authorEmail !== replierEmail
    ) {
      void sendLoungeReplyNotify({
        to: authorEmail,
        channel: thread.kind,
        replier_name: input.is_staff ? "Esi team" : displayNameFromEmail(replierEmail),
        reply_body: input.body,
        thread_title: thread.title,
      }).catch(() => undefined);
    }
  }

  return mapReply(data as Record<string, unknown>);
}

export async function resolveBetaLoungeThread(
  threadId: string,
  resolvedByUserId: string,
  status: "open" | "resolved"
): Promise<BetaLoungeThreadRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const patch =
    status === "resolved"
      ? {
          status: "resolved" as const,
          resolved_at: new Date().toISOString(),
          resolved_by: resolvedByUserId,
          updated_at: new Date().toISOString(),
        }
      : {
          status: "open" as const,
          resolved_at: null,
          resolved_by: null,
          updated_at: new Date().toISOString(),
        };

  const { data, error } = await admin
    .from("beta_lounge_threads")
    .update(patch)
    .eq("id", threadId)
    .select("*")
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data ? mapThread(data as Record<string, unknown>) : null;
}

export async function listMemberOfficeBookings(
  userId: string,
  email: string
): Promise<
  {
    id: string;
    starts_at: string;
    ends_at: string;
    host_name: string;
    status: string;
  }[]
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const normalized = email.trim().toLowerCase();
  const { data, error } = await admin
    .from("beta_intro_bookings")
    .select("id, starts_at, ends_at, status")
    .eq("booking_kind", "office")
    .eq("status", "confirmed")
    .or(`member_user_id.eq.${userId},applicant_email.eq.${normalized}`)
    .gte("starts_at", new Date().toISOString())
    .order("starts_at", { ascending: true });

  if (error) {
    if (/beta_intro_bookings|relation|does not exist/i.test(error.message)) return [];
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => ({
    id: String(row.id),
    starts_at: String(row.starts_at),
    ends_at: String(row.ends_at),
    host_name: "Esi Team",
    status: String(row.status),
  }));
}

export type LoungeFeedAttachment = {
  id: string;
  content_type: string;
  byte_size: number;
  original_filename: string | null;
  view_url: string | null;
};

export type LoungeFeedMessage = {
  id: string;
  type: "thread" | "reply";
  thread_id: string;
  author_user_id: string;
  /** Server-only; stripped before public API responses. */
  author_email?: string;
  author_name: string;
  author_initial: string;
  body: string;
  is_staff: boolean;
  created_at: string;
  reply_count?: number;
  thread_title?: string;
  status?: "open" | "resolved";
  attachments?: LoungeFeedAttachment[];
};

/** Strip author_email before returning lounge messages to members. */
export function publicLoungeMessage(message: LoungeFeedMessage): Omit<LoungeFeedMessage, "author_email"> {
  const { author_email: _omit, ...rest } = message;
  return rest;
}

export async function fetchChannelFeed(
  channel: string,
  since?: string
): Promise<LoungeFeedMessage[]> {
  const threads = await listBetaLoungeThreads({ kind: channel, limit: 80 });
  const messages: LoungeFeedMessage[] = [];

  for (const thread of threads) {
    if (since && thread.created_at <= since) {
      const replies = await listBetaLoungeReplies(thread.id);
      for (const reply of replies) {
        if (reply.created_at > since) {
          messages.push({
            id: reply.id,
            type: "reply",
            thread_id: thread.id,
            author_user_id: reply.author_user_id,
            author_email: reply.author_email,
            author_name: reply.is_staff ? "Esi team" : displayNameFromEmail(reply.author_email),
            author_initial: reply.is_staff ? "E" : initialFromEmail(reply.author_email),
            body: reply.body,
            is_staff: reply.is_staff,
            created_at: reply.created_at,
            thread_title: thread.title,
          });
        }
      }
      continue;
    }

    messages.push({
      id: thread.id,
      type: "thread",
      thread_id: thread.id,
      author_user_id: thread.author_user_id,
      author_email: thread.author_email,
      author_name: displayNameFromEmail(thread.author_email),
      author_initial: initialFromEmail(thread.author_email),
      body: thread.body,
      is_staff: false,
      created_at: thread.created_at,
      reply_count: thread.reply_count,
      thread_title: thread.title,
      status: thread.status,
    });

    const replies = await listBetaLoungeReplies(thread.id);
    for (const reply of replies) {
      if (since && reply.created_at <= since) continue;
      messages.push({
        id: reply.id,
        type: "reply",
        thread_id: thread.id,
        author_user_id: reply.author_user_id,
        author_email: reply.author_email,
        author_name: reply.is_staff ? "Esi team" : displayNameFromEmail(reply.author_email),
        author_initial: reply.is_staff ? "E" : initialFromEmail(reply.author_email),
        body: reply.body,
        is_staff: reply.is_staff,
        created_at: reply.created_at,
        thread_title: thread.title,
      });
    }
  }

  return messages.sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export function titleFromMessage(body: string, hasMedia = false): string {
  const line = body.split("\n").find((l) => l.trim())?.trim() ?? body.trim();
  if (line) return line.slice(0, 120);
  return hasMedia ? "Shared media" : "New message";
}
