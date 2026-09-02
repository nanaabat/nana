import { adminHasCapability } from "@/lib/auth/require-capability";
import { fetchTeamChatInbox } from "@/lib/db/team-chat";
import {
  TEAM_CHAIN_THREAD_ID,
  classifyChainFolder,
  type ChainInboxFolder,
} from "@/lib/projects/line-inbox";

export type TeamChainSummary = {
  id: string;
  kind: "team";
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

/**
 * Team Line appears only for Admin console capability.
 * Bodies stay in esi_team_chat_* (never esi_dm_*). Line only shows a gated stub + preview.
 */
export async function listTeamChainSummariesForUser(
  userId: string,
  email: string | null | undefined,
): Promise<TeamChainSummary[]> {
  void userId;
  const normalized = String(email || "").trim().toLowerCase();
  if (!normalized) return [];
  try {
    if (!(await adminHasCapability(normalized, "admin_console"))) return [];
  } catch {
    return [];
  }

  let lastBody: string | undefined;
  let lastAt: string | undefined;
  try {
    const inbox = await fetchTeamChatInbox(normalized, 1);
    const row = inbox[0];
    if (row) {
      lastBody = String(row.body || "").slice(0, 160);
      lastAt = String(row.created_at || "");
    }
  } catch {
    /* team tables may be missing */
  }

  const folder = classifyChainFolder({
    kind: "team",
    memberStatus: "accepted",
  });

  return [
    {
      id: TEAM_CHAIN_THREAD_ID,
      kind: "team",
      folder,
      memberStatus: "accepted",
      isCreator: false,
      pinnedToPrimary: false,
      peerHandle: "team",
      peerDisplayName: "Team Line",
      updatedAt: lastAt || new Date(0).toISOString(),
      lastBody: lastBody || "Open Team Line in Admin",
      lastAt,
    },
  ];
}
