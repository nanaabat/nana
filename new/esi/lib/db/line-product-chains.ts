import { isBetaEngineerUser } from "@/lib/beta/membership";
import { BETA_LOUNGE_CHANNELS } from "@/lib/beta/lounge-channels";
import { listBetaLoungeThreads } from "@/lib/db/beta-lounge";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { linePreviewBody } from "@/lib/chat/line-privacy";
import { chainChannelLabel } from "@/lib/projects/chain-display-name";
import {
  classifyChainFolder,
  loungeChainThreadId,
  type ChainInboxFolder,
  type LoungeChainKind,
} from "@/lib/projects/line-inbox";

export type ProductChainSummary = {
  id: string;
  kind: "lounge" | "beta";
  folder: ChainInboxFolder;
  memberStatus: "accepted";
  isCreator: boolean;
  pinnedToPrimary: boolean;
  peerHandle: string;
  peerDisplayName: string;
  updatedAt: string;
  lastBody?: string;
  lastAt?: string;
  /** Slack-style unread hint for Chains lounge list. */
  unread?: boolean;
};

async function lastLounge(kind: LoungeChainKind) {
  try {
    const feedKind = kind === "announcements" ? "announcements" : kind;
    const threads = await listBetaLoungeThreads({
      kind: feedKind as "general" | "bug" | "access" | "howto" | "announcements",
      limit: 1,
    });
    const row = threads[0];
    if (!row) return null;
    return {
      body: String(row.body || row.title || "").trim(),
      created_at: String(row.updated_at || row.created_at),
    };
  } catch {
    return null;
  }
}

/**
 * Lounge folder in Chains = same #channel rooms as ESI Beta Lounge.
 * Display as #slug chains (Slack channel list feel).
 */
export async function listLoungeChainSummariesForUser(
  userId: string,
  email: string | null | undefined,
  pinnedIds?: Set<string>,
): Promise<ProductChainSummary[]> {
  try {
    if (!(await isBetaEngineerUser(userId, email))) return [];
  } catch {
    return [];
  }

  const channels = BETA_LOUNGE_CHANNELS.filter((c) => !c.staffOnly || c.id === "announcements");
  const rows: ProductChainSummary[] = [];

  for (const ch of channels) {
    const kind = (ch.id === "announcements" ? "announcements" : ch.id) as LoungeChainKind;
    const id = loungeChainThreadId(kind);
    const last = await lastLounge(kind);
    const pinnedToPrimary = Boolean(pinnedIds?.has(id));
    rows.push({
      id,
      kind: kind === "announcements" ? "beta" : "lounge",
      folder: classifyChainFolder({
        kind: kind === "announcements" ? "beta" : "lounge",
        memberStatus: "accepted",
        pinnedToPrimary,
      }),
      memberStatus: "accepted",
      isCreator: false,
      pinnedToPrimary,
      peerHandle: ch.slug,
      peerDisplayName: chainChannelLabel(ch.label),
      updatedAt: last?.created_at || new Date(0).toISOString(),
      lastBody: last?.body ? linePreviewBody(last.body) : ch.description,
      lastAt: last?.created_at,
    });
  }

  return rows;
}

/** @deprecated Prefer listLoungeChainSummariesForUser (includes announcements as #announcements). */
export async function listBetaChainSummariesForUser(
  _userId: string,
  _email: string | null | undefined,
  _pinnedIds?: Set<string>,
): Promise<ProductChainSummary[]> {
  return [];
}

export async function userEmailForId(userId: string): Promise<string | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  try {
    const { data, error } = await admin.auth.admin.getUserById(userId);
    if (error || !data?.user?.email) return null;
    return data.user.email.trim().toLowerCase();
  } catch {
    return null;
  }
}
