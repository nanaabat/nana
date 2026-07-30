import type { ProjectRole } from "@/lib/db/project-access-types";

export type { ProjectRole } from "@/lib/db/project-access-types";

export function canOpenPr(role: ProjectRole): boolean {
  return role === "owner" || role === "maintainer" || role === "contributor";
}

export function canReviewPr(role: ProjectRole): boolean {
  return role === "owner" || role === "maintainer" || role === "reviewer";
}

export function canMergePr(role: ProjectRole): boolean {
  return role === "owner" || role === "maintainer";
}

export function canReadProject(role: ProjectRole): boolean {
  return role !== "none";
}

/** GOS Seal / piece write: owner, maintainer, contributor. */
export function canGosSealVault(role: ProjectRole): boolean {
  return role === "owner" || role === "maintainer" || role === "contributor";
}

/** GOS read / materialize: any vault member including viewer/reviewer. */
export function canGosReadVault(role: ProjectRole): boolean {
  return role !== "none";
}

/** Invite, change role, revoke pending, remove other members. */
export function canManageCollaborators(role: ProjectRole): boolean {
  return role === "owner" || role === "maintainer";
}

/** Visibility, title, transfer, delete vault. */
export function canChangeVaultSettings(role: ProjectRole): boolean {
  return role === "owner";
}

export function canDeleteVault(role: ProjectRole): boolean {
  return role === "owner";
}

/** Vault team chat: every member can read and send (including viewer). */
export function canUseVaultChat(role: ProjectRole): boolean {
  return role !== "none";
}

/** Partition accessible vaults for My vaults / Shared with me UI. */
export function partitionVaultMembership<T extends { membership_role?: string | null }>(
  projects: T[]
): { owned: T[]; shared: T[] } {
  const owned: T[] = [];
  const shared: T[] = [];
  for (const p of projects) {
    const role = String(p.membership_role || "").trim();
    // Missing role = treat as owned (legacy list payloads). Explicit collab roles = shared.
    if (!role || role === "owner") owned.push(p);
    else shared.push(p);
  }
  return { owned, shared };
}
