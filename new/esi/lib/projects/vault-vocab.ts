/**
 * Invitee copy: Open vs Knife vs Fork.
 * Pinups are same-vault. Zip inbox is fork rejoin, not a Pinup.
 */

export const CLONE_COPY =
  "Open vault joins this same vault_id with the same history. Bind a folder or Pull main. Do not Fork to start.";

export const OPEN_VAULT_COPY = CLONE_COPY;

export const KNIFE_COPY =
  "Knife stays in this vault: a new sheet or a second window. Soft-linked until Zip. Not a Pinup. Not a Fork.";

export const FORK_COPY =
  "Fork makes a new vault. Zip proposes that vault back to the parent. That is the Zip inbox, not Pinups.";

export const PINUP_VS_ZIP_COPY =
  "Pinups propose a lane onto this vault's main. Zip inbox is only for fork rejoins.";

export type VaultStartVerb = "open" | "clone" | "knife" | "fork";

export function vaultStartVerbCopy(verb: VaultStartVerb): string {
  if (verb === "knife") return KNIFE_COPY;
  if (verb === "fork") return FORK_COPY;
  return CLONE_COPY;
}

export function inviteRoleHint(): string {
  return "Add as Contributor so they add files (Seal, Office Hours). Owner Folds. Reviewer is optional for Crit-only.";
}

export function sameVaultIdCopy(vaultId: string | null | undefined): string {
  const id = String(vaultId || "").trim();
  if (!id) return OPEN_VAULT_COPY;
  return `Same vault_id ${id}. Desk, Rhino, and GOS clone open this vault, not a copy.`;
}
