import {
  chainBetaAlertCopy,
  chainGroupAlertCopy,
  chainLoungeAlertCopy,
  chainPrimaryAlertCopy,
  chainRequestAlertCopy,
  chainVaultAlertCopy,
} from "@/lib/projects/line-inbox";

const KIND_TEXT: Record<string, string> = {
  like: "loved your process",
  save: "saved your process",
  repost: "reposted your process",
  fork: "forked your vault",
  message: "sent you a Line",
  comment: "commented on your process",
  comment_reply: "replied to your comment",
  comment_like: "loved your comment",
  collab_invite: "invited you to collab",
  collab_accept: "joined your lane collab",
  process_continue: "continued your process",
  zip_proposed: "proposed a Zip rejoin",
  tag: "tagged you in a process",
  line: "sealed work on a vault you share",
};

export function activityCopyForNotification(kind: string, targetKind?: string | null): string {
  if (kind === "message") {
    if (targetKind === "project") return chainVaultAlertCopy();
    if (targetKind === "chain_request") return chainRequestAlertCopy();
    if (targetKind === "group_chain") return chainGroupAlertCopy();
    if (targetKind === "lounge") return chainLoungeAlertCopy();
    if (targetKind === "beta") return chainBetaAlertCopy();
    return chainPrimaryAlertCopy();
  }
  return KIND_TEXT[kind] ?? "engaged with your work";
}
