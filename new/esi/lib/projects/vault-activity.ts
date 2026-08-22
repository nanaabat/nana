/**
 * Vault collab activity: added, Office Hours opened, folded, Zip proposed.
 * Kind keys keep pinup_* / review_* for backend stability.
 */

export const VAULT_ACTIVITY_KINDS = [
  "member_added",
  "pinup_opened",
  "critique_left",
  "pinup_folded",
  "review_opened",
  "review_merged",
  "zip_proposed",
] as const;

export type VaultActivityKind = (typeof VAULT_ACTIVITY_KINDS)[number];

export function vaultActivityBody(kind: VaultActivityKind, params: {
  vaultTitle?: string;
  pinupTitle?: string;
  actorLabel?: string;
}): string {
  const vault = params.vaultTitle || "this vault";
  const session = params.pinupTitle || "Office Hours";
  const who = params.actorLabel || "Someone";
  switch (kind) {
    case "member_added":
      return `${who} added you to ${vault}. Open vault to Land the same sheets.`;
    case "pinup_opened":
    case "review_opened":
      return `${who} opened Office Hours (${session}) on ${vault}.`;
    case "critique_left":
      return `${who} left a critique on ${session}.`;
    case "pinup_folded":
    case "review_merged":
      return `${who} folded ${session} to main on ${vault}. See Pinup for folders and updates on main. Pull to get the new tip.`;
    case "zip_proposed":
      return `${who} proposed a Zip to ${vault}.`;
    default:
      return `${who} updated ${vault}.`;
  }
}

export function vaultActivityHref(
  projectId: string,
  pinupId?: string | null,
  kind?: VaultActivityKind
): string {
  const base = `/projects/${projectId}`;
  if (kind === "zip_proposed") return `${base}?tab=sheets`;
  if (kind === "pinup_folded" || kind === "review_merged") {
    return `${base}?tab=pinups`;
  }
  if (pinupId) return `${base}?tab=office_hours&pinup=${encodeURIComponent(pinupId)}`;
  return base;
}

/** Who should be told (never the actor). */
export function vaultActivityRecipients(kind: VaultActivityKind, people: {
  actorId: string;
  inviteeId?: string | null;
  pinupAuthorId?: string | null;
  ownerId?: string | null;
  maintainerIds?: string[];
  criticIds?: string[];
}): string[] {
  const actor = String(people.actorId || "").trim();
  const set = new Set<string>();
  const add = (id: string | null | undefined) => {
    const v = String(id || "").trim();
    if (v && v !== actor) set.add(v);
  };
  switch (kind) {
    case "member_added":
      add(people.inviteeId);
      break;
    case "pinup_opened":
    case "review_opened":
      add(people.ownerId);
      for (const id of people.maintainerIds || []) add(id);
      for (const id of people.criticIds || []) add(id);
      break;
    case "critique_left":
      add(people.pinupAuthorId);
      add(people.ownerId);
      break;
    case "pinup_folded":
    case "review_merged":
      add(people.pinupAuthorId);
      add(people.ownerId);
      for (const id of people.maintainerIds || []) add(id);
      for (const id of people.criticIds || []) add(id);
      break;
    case "zip_proposed":
      add(people.ownerId);
      for (const id of people.maintainerIds || []) add(id);
      break;
    default:
      break;
  }
  return Array.from(set);
}
