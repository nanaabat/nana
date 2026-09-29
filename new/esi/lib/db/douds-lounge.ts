import { isEmailAdmin } from "@/lib/auth/require-admin";
import { decryptDmBody, encryptDmBody } from "@/lib/chat/dm-crypto";
import { linePreviewBody } from "@/lib/chat/line-privacy";
import { ChatMessageValidationError, sanitizeChatMessageBody } from "@/lib/chat/message-security";
import { splitLineBodyMedia } from "@/lib/ii1/line-attach-media";
import { getDoudCampusSignupByEmail } from "@/lib/db/doud-campus-signups";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { userPaidDoudCampus } from "@/lib/doud-campus/access";
import {
  DOUDS_CAMPUS_CHANNEL,
  DOUDS_CAMPUS_DESCRIPTION,
  DOUDS_CAMPUS_SLUG,
  DOUDS_CAMPUS_THREAD_ID,
  canSeeDoudsGroupChain,
  canSeeDoudsLounge,
  doudsChainAllowsImages,
  doudsGroupThreadId,
  parseDoudsChainThreadId,
  slugifyDoudsGroupName,
  type DoudsChainRef,
} from "@/lib/doud-campus/douds-chains";
import { chainChannelLabel } from "@/lib/projects/chain-display-name";
import { classifyChainFolder, type ChainInboxFolder } from "@/lib/projects/line-inbox";

export const DOUDS_LOUNGE_MIGRATION_HINT =
  "Douds Lounge tables are missing. Apply migration 20260929120000_douds_lounge.sql.";

export type DoudsChainSummary = {
  id: string;
  kind: "douds";
  folder: ChainInboxFolder;
  memberStatus: "accepted";
  isCreator: boolean;
  pinnedToPrimary: boolean;
  peerHandle: string;
  peerDisplayName: string;
  updatedAt: string;
  lastBody?: string;
  lastAt?: string;
};

export type DoudCampusGroupRecord = {
  id: string;
  slug: string;
  name: string;
  createdAt: string;
  members: Array<{ email: string; userId: string | null }>;
};

type GroupRow = {
  id: string;
  slug: string;
  name: string;
  created_at: string;
};

type MemberRow = {
  group_id: string;
  email: string;
  user_id: string | null;
};

function missingTable(message: string): boolean {
  return /doud_campus_groups|doud_campus_group_members|doud_campus_chain_messages|relation|does not exist|could not find the table/i.test(
    message,
  );
}

export class DoudsChainAccessError extends Error {
  constructor(message = "forbidden") {
    super(message);
    this.name = "DoudsChainAccessError";
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function doudsLoungeFlags(
  userId: string,
  email: string | null | undefined,
): Promise<{ staffOrAdmin: boolean; doudCampus: boolean }> {
  const normalized = normalizeEmail(String(email || ""));
  const [staffOrAdmin, doudCampus] = await Promise.all([
    normalized ? isEmailAdmin(normalized).catch(() => false) : Promise.resolve(false),
    userPaidDoudCampus(userId).catch(() => false),
  ]);
  return { staffOrAdmin, doudCampus };
}

export async function userCanOpenDoudsLounge(
  userId: string,
  email: string | null | undefined,
): Promise<boolean> {
  return canSeeDoudsLounge(await doudsLoungeFlags(userId, email));
}

async function listGroupRows(): Promise<GroupRow[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("doud_campus_groups")
    .select("id, slug, name, created_at")
    .order("name", { ascending: true });
  if (error) {
    if (missingTable(error.message)) return [];
    throw new Error(error.message);
  }
  return (data ?? []) as GroupRow[];
}

async function listMemberRows(groupIds: string[]): Promise<MemberRow[]> {
  if (!groupIds.length) return [];
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("doud_campus_group_members")
    .select("group_id, email, user_id")
    .in("group_id", groupIds);
  if (error) {
    if (missingTable(error.message)) return [];
    throw new Error(error.message);
  }
  return (data ?? []) as MemberRow[];
}

function groupRecords(groups: GroupRow[], members: MemberRow[]): DoudCampusGroupRecord[] {
  return groups.map((group) => ({
    id: group.id,
    slug: group.slug,
    name: group.name,
    createdAt: group.created_at,
    members: members
      .filter((member) => member.group_id === group.id)
      .map((member) => ({
        email: member.email,
        userId: member.user_id,
      })),
  }));
}

export async function listDoudCampusGroups(): Promise<DoudCampusGroupRecord[]> {
  const groups = await listGroupRows();
  const members = await listMemberRows(groups.map((group) => group.id));
  return groupRecords(groups, members);
}

function memberOf(
  group: DoudCampusGroupRecord,
  email: string,
  userId: string,
): boolean {
  const normalized = normalizeEmail(email);
  return group.members.some(
    (member) =>
      (normalized && member.email === normalized) ||
      (member.userId && member.userId === userId),
  );
}

async function visibleGroups(
  userId: string,
  email: string,
  staffOrAdmin: boolean,
): Promise<DoudCampusGroupRecord[]> {
  const groups = await listDoudCampusGroups();
  if (staffOrAdmin) return groups;
  return groups.filter((group) =>
    canSeeDoudsGroupChain({
      staffOrAdmin: false,
      member: memberOf(group, email, userId),
    }),
  );
}

async function lastChannelPreview(channel: string): Promise<{ body: string; createdAt: string } | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("doud_campus_chain_messages")
    .select("body, created_at")
    .eq("channel", channel)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    if (missingTable(error.message)) return null;
    throw new Error(error.message);
  }
  if (!data) return null;
  const body = decryptDmBody(String((data as { body?: string }).body || ""));
  return {
    body,
    createdAt: String((data as { created_at?: string }).created_at || ""),
  };
}

function summaryFor(input: {
  id: string;
  slug: string;
  fallback: string;
  last: { body: string; createdAt: string } | null;
  pinnedToPrimary: boolean;
}): DoudsChainSummary {
  return {
    id: input.id,
    kind: "douds",
    folder: classifyChainFolder({
      kind: "douds",
      memberStatus: "accepted",
      pinnedToPrimary: input.pinnedToPrimary,
    }),
    memberStatus: "accepted",
    isCreator: false,
    pinnedToPrimary: input.pinnedToPrimary,
    peerHandle: input.slug,
    peerDisplayName: chainChannelLabel(input.slug),
    updatedAt: input.last?.createdAt || new Date(0).toISOString(),
    lastBody: input.last?.body ? linePreviewBody(input.last.body) : input.fallback,
    lastAt: input.last?.createdAt,
  };
}

export async function listDoudsChainSummariesForUser(
  userId: string,
  email: string | null | undefined,
  pinnedIds?: Set<string>,
): Promise<DoudsChainSummary[]> {
  const flags = await doudsLoungeFlags(userId, email);
  if (!canSeeDoudsLounge(flags)) return [];
  const normalized = normalizeEmail(String(email || ""));
  const groups = await visibleGroups(userId, normalized, flags.staffOrAdmin);
  const campusLast = await lastChannelPreview(DOUDS_CAMPUS_CHANNEL).catch(() => null);
  const rows: DoudsChainSummary[] = [
    summaryFor({
      id: DOUDS_CAMPUS_THREAD_ID,
      slug: DOUDS_CAMPUS_SLUG,
      fallback: DOUDS_CAMPUS_DESCRIPTION,
      last: campusLast,
      pinnedToPrimary: Boolean(pinnedIds?.has(DOUDS_CAMPUS_THREAD_ID)),
    }),
  ];
  for (const group of groups) {
    const id = doudsGroupThreadId(group.id);
    const last = await lastChannelPreview(group.id).catch(() => null);
    rows.push(
      summaryFor({
        id,
        slug: group.slug,
        fallback: `${group.name}. Only this group, plus staff and admin.`,
        last,
        pinnedToPrimary: Boolean(pinnedIds?.has(id)),
      }),
    );
  }
  return rows;
}

async function assertRoomAccess(
  userId: string,
  email: string,
  room: DoudsChainRef,
): Promise<void> {
  const flags = await doudsLoungeFlags(userId, email);
  if (!canSeeDoudsLounge(flags)) {
    throw new DoudsChainAccessError("Douds Lounge is for Doud Campus");
  }
  if (room.scope === "campus") return;
  if (flags.staffOrAdmin) return;
  const groups = await listDoudCampusGroups();
  const group = groups.find((row) => row.id === room.groupId);
  if (!group || !memberOf(group, email, userId)) {
    throw new DoudsChainAccessError("This group chain is only for that group");
  }
}

export type DoudsChainMessage = {
  id: string;
  senderId: string;
  senderDisplayName?: string;
  body: string;
  createdAt: string;
};

export async function listDoudsChainMessages(input: {
  threadId: string;
  userId: string;
  email: string;
}): Promise<DoudsChainMessage[]> {
  const room = parseDoudsChainThreadId(input.threadId);
  if (!room) throw new DoudsChainAccessError("forbidden");
  await assertRoomAccess(input.userId, input.email, room);
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("doud_campus_chain_messages")
    .select("id, author_user_id, author_name, body, created_at")
    .eq("channel", room.channel)
    .order("created_at", { ascending: true })
    .limit(400);
  if (error) {
    if (missingTable(error.message)) return [];
    throw new Error(error.message);
  }
  return (data ?? []).map((row) => {
    const name = String((row as { author_name?: string }).author_name || "").trim();
    return {
      id: String((row as { id: string }).id),
      senderId: String((row as { author_user_id: string }).author_user_id),
      senderDisplayName: name || undefined,
      body: decryptDmBody(String((row as { body?: string }).body || "")),
      createdAt: String((row as { created_at: string }).created_at),
    };
  });
}

async function authorNameFor(userId: string, email: string): Promise<string> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return email.split("@")[0] || "Doud";
  const { data } = await admin
    .from("esi_profiles")
    .select("display_name, handle")
    .eq("user_id", userId)
    .maybeSingle();
  const display = String((data as { display_name?: string } | null)?.display_name || "").trim();
  const handle = String((data as { handle?: string } | null)?.handle || "").trim();
  return display || handle || email.split("@")[0] || "Doud";
}

export async function sendDoudsChainMessage(input: {
  threadId: string;
  userId: string;
  email: string;
  body: string;
}): Promise<DoudsChainMessage> {
  const room = parseDoudsChainThreadId(input.threadId);
  if (!room) throw new DoudsChainAccessError("forbidden");
  await assertRoomAccess(input.userId, input.email, room);
  const body = sanitizeChatMessageBody(input.body, 4000);
  if (!doudsChainAllowsImages(input.threadId)) {
    const split = splitLineBodyMedia(body);
    if (split.media.length > 0) {
      throw new ChatMessageValidationError("Images are not allowed in this chain");
    }
  }
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  const authorName = await authorNameFor(input.userId, input.email);
  const { data, error } = await admin
    .from("doud_campus_chain_messages")
    .insert({
      channel: room.channel,
      author_user_id: input.userId,
      author_email: normalizeEmail(input.email),
      author_name: authorName.slice(0, 80),
      body: encryptDmBody(body),
    })
    .select("id, created_at")
    .single();
  if (error) {
    if (missingTable(error.message)) throw new Error(DOUDS_LOUNGE_MIGRATION_HINT);
    throw new Error(error.message);
  }
  return {
    id: String((data as { id: string }).id),
    senderId: input.userId,
    senderDisplayName: authorName,
    body,
    createdAt: String((data as { created_at?: string }).created_at || new Date().toISOString()),
  };
}

async function uniqueSlug(base: string): Promise<string> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return base;
  let slug = base;
  for (let n = 2; n < 40; n += 1) {
    const { data, error } = await admin
      .from("doud_campus_groups")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();
    if (error) {
      if (missingTable(error.message)) throw new Error(DOUDS_LOUNGE_MIGRATION_HINT);
      throw new Error(error.message);
    }
    if (!data) return slug;
    slug = `${base.slice(0, 44)}-${n}`;
  }
  return `${base.slice(0, 40)}-${Date.now().toString(36)}`;
}

export async function createDoudCampusGroup(name: string): Promise<DoudCampusGroupRecord> {
  const clean = name.trim().replace(/\s+/g, " ");
  if (clean.length < 2 || clean.length > 80) {
    throw new ChatMessageValidationError("Group name must be 2 to 80 characters");
  }
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  const slug = await uniqueSlug(slugifyDoudsGroupName(clean));
  const { data, error } = await admin
    .from("doud_campus_groups")
    .insert({ slug, name: clean })
    .select("id, slug, name, created_at")
    .single();
  if (error) {
    if (missingTable(error.message)) throw new Error(DOUDS_LOUNGE_MIGRATION_HINT);
    throw new Error(error.message);
  }
  const row = data as GroupRow;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    createdAt: row.created_at,
    members: [],
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function addDoudCampusGroupMember(input: {
  groupId: string;
  email: string;
}): Promise<void> {
  const email = normalizeEmail(input.email);
  if (!EMAIL_RE.test(email)) {
    throw new ChatMessageValidationError("Enter a valid email");
  }
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  const signup = await getDoudCampusSignupByEmail(email).catch(() => null);
  const { error } = await admin.from("doud_campus_group_members").upsert(
    {
      group_id: input.groupId,
      email,
      user_id: signup?.userId ?? null,
    },
    { onConflict: "group_id,email" },
  );
  if (error) {
    if (missingTable(error.message)) throw new Error(DOUDS_LOUNGE_MIGRATION_HINT);
    throw new Error(error.message);
  }
}

export async function removeDoudCampusGroupMember(input: {
  groupId: string;
  email: string;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  const { error } = await admin
    .from("doud_campus_group_members")
    .delete()
    .eq("group_id", input.groupId)
    .eq("email", normalizeEmail(input.email));
  if (error) {
    if (missingTable(error.message)) throw new Error(DOUDS_LOUNGE_MIGRATION_HINT);
    throw new Error(error.message);
  }
}
