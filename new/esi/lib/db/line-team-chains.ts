import { TEAM_CHAT_CHANNELS } from "@/lib/admin/team-chat-channels";
import { adminHasCapability } from "@/lib/auth/require-capability";
import { fetchTeamChatFeed } from "@/lib/db/team-chat";
import { linePreviewBody } from "@/lib/chat/line-privacy";
import { chainChannelLabel } from "@/lib/projects/chain-display-name";
import {
  TEAM_CHAIN_THREAD_ID,
  classifyChainFolder,
  teamChainThreadId,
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
 * Team Line = admin team chains (Slack workspace-style for the admin team).
 * Bodies stay in esi_team_chat_* (never esi_dm_*). Ownership: admin_console capability.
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

  const folder = classifyChainFolder({
    kind: "team",
    memberStatus: "accepted",
  });

  const rows: TeamChainSummary[] = [];

  for (const ch of TEAM_CHAT_CHANNELS) {
    let lastBody: string | undefined;
    let lastAt: string | undefined;
    try {
      const feed = await fetchTeamChatFeed(ch.id);
      const last = feed[feed.length - 1];
      if (last) {
        lastBody = String(last.body || "").slice(0, 160);
        lastAt = String(last.created_at || "");
      }
    } catch {
      /* team tables may be missing */
    }

    const id = ch.id === "general" ? TEAM_CHAIN_THREAD_ID : teamChainThreadId(ch.id);
    rows.push({
      id,
      kind: "team",
      folder,
      memberStatus: "accepted",
      isCreator: false,
      pinnedToPrimary: false,
      peerHandle: ch.label,
      peerDisplayName: chainChannelLabel(ch.label),
      updatedAt: lastAt || new Date(0).toISOString(),
      lastBody: lastBody ? linePreviewBody(lastBody) : ch.description,
      lastAt,
    });
  }

  return rows;
}
