/**
 * Shared Doud collab write lane for every CAD host (Rhino, Illustrator, Revit later).
 * Owner/maintainer write main. Contributors write a personal branch named @handle.
 * Same account + same vault always reuse that branch. Viewers do not write.
 */

export type DoudVaultRole =
  | "owner"
  | "maintainer"
  | "contributor"
  | "reviewer"
  | "viewer"
  | "none";

export function normalizeDoudVaultRole(raw: string | null | undefined): DoudVaultRole {
  const role = String(raw || "").trim().toLowerCase();
  if (
    role === "owner" ||
    role === "maintainer" ||
    role === "contributor" ||
    role === "reviewer" ||
    role === "viewer"
  ) {
    return role;
  }
  return "none";
}

/** Local Core / no role yet: treat as owner so solo modeling is not blocked. */
export function shouldWriteMain(role: string | null | undefined): boolean {
  if (role == null || String(role).trim() === "") return true;
  const n = normalizeDoudVaultRole(role);
  return n === "owner" || n === "maintainer";
}

export function canWriteBranch(role: string | null | undefined): boolean {
  if (role == null || String(role).trim() === "") return true;
  const n = normalizeDoudVaultRole(role);
  return n === "owner" || n === "maintainer" || n === "contributor";
}

export function isReadOnlyRole(role: string | null | undefined): boolean {
  const n = normalizeDoudVaultRole(role);
  return n === "viewer" || n === "reviewer";
}

export function isRemovedRole(role: string | null | undefined): boolean {
  return normalizeDoudVaultRole(role) === "none" && Boolean(String(role || "").trim());
}

export function sanitizeActorHandle(raw: string | null | undefined): string {
  const s = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/@.*$/, "")
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return s || "member";
}

export function actorHandleFromIdentity(input: {
  actorHandle?: string | null;
  email?: string | null;
  userId?: string | null;
  fallback?: string | null;
}): string {
  if (input.actorHandle && input.actorHandle.trim()) {
    return sanitizeActorHandle(input.actorHandle);
  }
  if (input.email && input.email.includes("@")) {
    return sanitizeActorHandle(input.email.split("@")[0]);
  }
  const id = String(input.userId || "").replace(/-/g, "");
  if (id.length >= 8) return `u${id.slice(0, 8)}`;
  return sanitizeActorHandle(input.fallback || "member");
}

/** Visible branch tab: @alex. Same handle always produces the same name. */
export function personalBranchName(handle: string | null | undefined): string {
  return `@${sanitizeActorHandle(handle)}`;
}

/**
 * Core timeline id for a contributor. Deterministic from the Esi user id so a
 * second PC or a later download reconnects the same branch instead of minting another.
 */
export function personalTimelineId(
  userId: string | null | undefined,
  handle?: string | null,
): string {
  const id = String(userId || "")
    .trim()
    .replace(/-/g, "")
    .toLowerCase();
  if (id.length >= 8) return `tl_collab_${id}`;
  return `tl_collab_${sanitizeActorHandle(handle)}`;
}

export function isPersonalTimeline(timelineId: string | null | undefined): boolean {
  return String(timelineId || "").startsWith("tl_collab_");
}

export type DoudWriteLane = {
  timelineId: string;
  branchName: string;
  branchKind: "main" | "branch";
  actorLabel: string;
  readOnly: boolean;
};

export function resolveWriteLane(input: {
  role?: string | null;
  userId?: string | null;
  actorHandle?: string | null;
  email?: string | null;
  fallbackHandle?: string | null;
  /** Reuse a sidecar timeline when it already is this person's collab line. */
  existingTimelineId?: string | null;
}): DoudWriteLane {
  const handle = actorHandleFromIdentity({
    actorHandle: input.actorHandle,
    email: input.email,
    userId: input.userId,
    fallback: input.fallbackHandle,
  });
  const actorLabel = handle;
  const explicitRole = String(input.role || "").trim();
  if (isReadOnlyRole(input.role) || (explicitRole && normalizeDoudVaultRole(input.role) === "none")) {
    return {
      timelineId: "tl_main",
      branchName: "main",
      branchKind: "main",
      actorLabel,
      readOnly: true,
    };
  }
  if (shouldWriteMain(input.role)) {
    return {
      timelineId: "tl_main",
      branchName: "main",
      branchKind: "main",
      actorLabel,
      readOnly: false,
    };
  }
  const mine = personalTimelineId(input.userId, handle);
  const existing = String(input.existingTimelineId || "").trim();
  const timelineId = existing === mine || isPersonalTimeline(existing) ? existing || mine : mine;
  return {
    timelineId,
    branchName: personalBranchName(handle),
    branchKind: "branch",
    actorLabel,
    readOnly: false,
  };
}

/** Stamp CAD session linked_vaults so a person-to-person share reconnects onto @handle. */
export function linkedVaultWriteLaneFields(input: {
  membershipRole?: string | null;
  userId?: string | null;
  actorHandle?: string | null;
  email?: string | null;
}): { working_branch: string; timeline_id: string } {
  const lane = resolveWriteLane({
    role: input.membershipRole,
    userId: input.userId,
    actorHandle: input.actorHandle,
    email: input.email,
  });
  return {
    working_branch: lane.branchName,
    timeline_id: lane.timelineId,
  };
}

export function isForeignVaultLinkFailure(message: string | null | undefined): boolean {
  const msg = String(message || "");
  return /vault linked to another account/i.test(msg) || /not a member/i.test(msg);
}

export const DOUD_COLLAB_COPY = {
  revoked:
    "You no longer have access to this vault. The local file is unchanged. Connect will not create a new vault.",
  viewOnly: "View only. History is here. Your role cannot add moments or Seals.",
  saveFirst: "Save the file so this sheet can live on the vault, then Connect.",
  sheetRegisterFailed: "This vault is not on your account yet. Sign in at /dood, then Connect again.",
  personalBranch: "Your work is on your branch. Main does not move until an owner promotes it.",
} as const;
