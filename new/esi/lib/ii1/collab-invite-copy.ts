export type CollabInviteMode = "remake" | "lane" | "collaborator";

export function normalizeCollabInviteMode(
  value: string | null | undefined,
): CollabInviteMode {
  if (value === "lane") return "lane";
  if (value === "collaborator") return "collaborator";
  return "remake";
}

/** Inbox line under Accept / Decline (matches Remake invite tone). */
export function formatCollabInviteInboxCopy(opts: {
  inviterHandle?: string | null;
  inviteMode?: string | null;
  assignedTypeIndex?: number | null;
  sourceCaption?: string | null;
}): string {
  const who = opts.inviterHandle?.trim()
    ? `@${opts.inviterHandle.trim().replace(/^@/, "")}`
    : "someone";
  const mode = normalizeCollabInviteMode(opts.inviteMode);
  if (mode === "collaborator") {
    return `${who} invited you to collaborate`;
  }
  if (mode === "lane") {
    const raw = opts.assignedTypeIndex;
    if (raw != null && Number.isFinite(Number(raw))) {
      const lane = Math.max(1, Math.min(3, Math.floor(Number(raw)) + 1));
      return `${who} invited you to lane T${lane}`;
    }
    return `${who} invited you to a lane`;
  }
  const cap = (opts.sourceCaption ?? "").trim().slice(0, 80);
  return cap ? `${who} invited you to remake: ${cap}` : `${who} invited you to remake`;
}

/** Panel heading when several invite kinds may appear together. */
export function collabInviteInboxTitle(
  invites: Array<{ inviteMode?: string | null }>,
): string {
  if (invites.length === 0) return "Invites";
  const modes = new Set(invites.map((i) => normalizeCollabInviteMode(i.inviteMode)));
  if (modes.size === 1) {
    if (modes.has("remake")) return "Remake invites";
    if (modes.has("collaborator")) return "Collaborator invites";
    if (modes.has("lane")) return "Lane invites";
  }
  return "Invites";
}

/** Only remake Accept should jump to the new post. Collab / lane stay on the source. */
export function shouldNavigateAfterCollabAccept(
  inviteMode: string | null | undefined,
): boolean {
  return normalizeCollabInviteMode(inviteMode) === "remake";
}
