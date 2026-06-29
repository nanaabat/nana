import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { BetaLoungeKind } from "@/lib/beta/lounge-kinds";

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
  return /beta_lounge_threads|beta_lounge_replies|relation|does not exist/i.test(message);
}

function mapThread(raw: Record<string, unknown>): BetaLoungeThreadRow {
  return {
    id: String(raw.id),
    author_user_id: String(raw.author_user_id),
    author_email: String(raw.author_email),
    kind: String(raw.kind) as BetaLoungeKind,
    title: String(raw.title),
    body: String(raw.body),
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
    body: String(raw.body),
    is_staff: Boolean(raw.is_staff),
    created_at: String(raw.created_at),
  };
}

function displayNameFromEmail(email: string): string {
  const local = email.split("@")[0] ?? "engineer";
  return local.replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function threadWithDisplayName(thread: BetaLoungeThreadRow) {
  return {
    ...thread,
    author_name: displayNameFromEmail(thread.author_email),
  };
}

export function replyWithDisplayName(reply: BetaLoungeReplyRow) {
  return {
    ...reply,
    author_name: reply.is_staff ? "Esi team" : displayNameFromEmail(reply.author_email),
  };
}

export async function listBetaLoungeThreads(params?: {
  kind?: BetaLoungeKind;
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
  kind: BetaLoungeKind;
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
      body: input.body.trim().slice(0, 8000),
      status: "open",
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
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
      body: input.body.trim().slice(0, 4000),
      is_staff: input.is_staff,
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);

  const thread = await getBetaLoungeThread(input.thread_id);
  if (thread) {
    await admin
      .from("beta_lounge_threads")
      .update({
        reply_count: thread.reply_count + 1,
        updated_at: new Date().toISOString(),
      })
      .eq("id", input.thread_id);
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
    host_email: string;
    status: string;
  }[]
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const normalized = email.trim().toLowerCase();
  const { data, error } = await admin
    .from("beta_intro_bookings")
    .select("id, starts_at, ends_at, host_email, status")
    .eq("booking_kind", "office")
    .eq("status", "confirmed")
    .or(`member_user_id.eq.${userId},applicant_email.eq.${normalized}`)
    .gte("starts_at", new Date().toISOString())
    .order("starts_at", { ascending: true });

  if (error) {
    if (/beta_intro_bookings|relation|does not exist/i.test(error.message)) return [];
    throw new Error(error.message);
  }

  return (data ?? []) as {
    id: string;
    starts_at: string;
    ends_at: string;
    host_email: string;
    status: string;
  }[];
}
