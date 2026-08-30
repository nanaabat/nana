import { isBetaEngineerUser } from "@/lib/beta/membership";
import { listBetaLoungeThreads } from "@/lib/db/beta-lounge";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  BETA_CHAIN_THREAD_ID,
  LOUNGE_CHAIN_THREAD_ID,
  classifyChainFolder,
  type ChainInboxFolder,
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
};

async function lastLounge(kind: "general" | "announcements") {
  try {
    const threads = await listBetaLoungeThreads({ kind, limit: 1 });
    const row = threads[0];
    if (!row) return null;
    return { body: String(row.body || row.title || "").trim(), created_at: String(row.updated_at || row.created_at) };
  } catch {
    return null;
  }
}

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
  const last = await lastLounge("general");
  const pinnedToPrimary = Boolean(pinnedIds?.has(LOUNGE_CHAIN_THREAD_ID));
  return [
    {
      id: LOUNGE_CHAIN_THREAD_ID,
      kind: "lounge",
      folder: classifyChainFolder({ kind: "lounge", memberStatus: "accepted", pinnedToPrimary }),
      memberStatus: "accepted",
      isCreator: false,
      pinnedToPrimary,
      peerHandle: "lounge",
      peerDisplayName: "Beta Lounge",
      updatedAt: last?.created_at || new Date(0).toISOString(),
      lastBody: last?.body,
      lastAt: last?.created_at,
    },
  ];
}

export async function listBetaChainSummariesForUser(
  userId: string,
  email: string | null | undefined,
  pinnedIds?: Set<string>,
): Promise<ProductChainSummary[]> {
  try {
    if (!(await isBetaEngineerUser(userId, email))) return [];
  } catch {
    return [];
  }
  const last = await lastLounge("announcements");
  const pinnedToPrimary = Boolean(pinnedIds?.has(BETA_CHAIN_THREAD_ID));
  return [
    {
      id: BETA_CHAIN_THREAD_ID,
      kind: "beta",
      folder: classifyChainFolder({ kind: "beta", memberStatus: "accepted", pinnedToPrimary }),
      memberStatus: "accepted",
      isCreator: false,
      pinnedToPrimary,
      peerHandle: "beta",
      peerDisplayName: "Beta program",
      updatedAt: last?.created_at || new Date(0).toISOString(),
      lastBody: last?.body,
      lastAt: last?.created_at,
    },
  ];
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
