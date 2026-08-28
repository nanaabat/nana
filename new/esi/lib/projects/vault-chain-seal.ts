/**
 * Seal → vault group chain → Line lane → collaborator notifications.
 *
 * Hook site: `app/api/gos/seal/route.ts` inside `respond()` after `createGosMoment`.
 * Fire-and-forget, same pattern as pinup open/fold → vault chat in `lib/db/pinups.ts`.
 *
 * Flow:
 * 1. `vaultSealChainPing()` body
 * 2. `createVaultChatMessage` (vault group chain)
 * 3. `createShippedLine` with vault work ref (Line lane). Public vault → public Line;
 *    otherwise visibility `vault` so only owner + collaborators see it.
 * 4. `notifyEngagementRecipient` for each other vault member (in-app Activity + optional email)
 */

import type { User } from "@supabase/supabase-js";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { getProfileByUserId } from "@/lib/db/profiles";
import { formatLineAboutBody, vaultProjectIdFromLineBody } from "@/lib/ii1/line-work-ref";
import type { Ii1LineVisibility } from "@/lib/ii1/shipped-lines";
import { publicVaultDetailsHref } from "@/lib/projects/public-vault-href";
import { vaultGroupChainHref, vaultSealChainPing } from "@/lib/projects/line";

export type VaultSealChainInput = {
  projectId: string;
  actor: User;
  sheetKey: string;
  sealLabel?: string | null;
  laneKey?: string | null;
};

export function vaultSealLineVisibility(vaultVisibility: string | null | undefined): Ii1LineVisibility {
  return String(vaultVisibility || "").trim().toLowerCase() === "public" ? "public" : "vault";
}

export function vaultSealWorkPath(input: {
  projectId: string;
  vaultVisibility: string | null | undefined;
  ownerHandle?: string | null;
  slug?: string | null;
}): string {
  if (String(input.vaultVisibility || "").trim().toLowerCase() === "public") {
    return publicVaultDetailsHref({
      handle: input.ownerHandle,
      vaultId: input.projectId,
      slug: input.slug,
      visibility: "public",
    });
  }
  return vaultGroupChainHref(input.projectId);
}

export { vaultProjectIdFromLineBody };

export async function listMemberVaultProjectIds(userId: string): Promise<Set<string>> {
  const ids = new Set<string>();
  const uid = String(userId || "").trim();
  if (!uid) return ids;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return ids;

  const { data: owned, error: ownedErr } = await admin
    .from("projects")
    .select("id")
    .eq("owner_id", uid);
  if (!ownedErr) {
    for (const row of owned ?? []) {
      const id = String((row as { id?: string }).id || "").trim();
      if (id) ids.add(id);
    }
  }

  const { data: collab, error: collabErr } = await admin
    .from("project_collaborators")
    .select("project_id")
    .eq("user_id", uid);
  if (!collabErr) {
    for (const row of collab ?? []) {
      const id = String((row as { project_id?: string }).project_id || "").trim();
      if (id) ids.add(id);
    }
  }
  return ids;
}

async function loadVaultSealContext(projectId: string): Promise<{
  ownerId: string;
  visibility: string;
  slug: string | null;
  ownerHandle: string | null;
  memberIds: string[];
} | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data: project, error } = await admin
    .from("projects")
    .select("id, owner_id, visibility, slug")
    .eq("id", projectId)
    .maybeSingle();
  if (error || !project) return null;
  const ownerId = String((project as { owner_id?: string }).owner_id || "").trim();
  if (!ownerId) return null;

  const { data: collabRows } = await admin
    .from("project_collaborators")
    .select("user_id")
    .eq("project_id", projectId);

  const memberIds = new Set<string>([ownerId]);
  for (const row of collabRows ?? []) {
    const id = String((row as { user_id?: string }).user_id || "").trim();
    if (id) memberIds.add(id);
  }

  const ownerProfile = await getProfileByUserId(ownerId).catch(() => null);
  return {
    ownerId,
    visibility: String((project as { visibility?: string }).visibility || "private"),
    slug: (project as { slug?: string | null }).slug != null ? String(project.slug) : null,
    ownerHandle: ownerProfile?.handle ?? null,
    memberIds: [...memberIds],
  };
}

async function fanoutVaultSealLine(input: VaultSealChainInput, pingBody: string): Promise<void> {
  const ctx = await loadVaultSealContext(input.projectId);
  if (!ctx) return;

  const visibility = vaultSealLineVisibility(ctx.visibility);
  const workPath = vaultSealWorkPath({
    projectId: input.projectId,
    vaultVisibility: ctx.visibility,
    ownerHandle: ctx.ownerHandle,
    slug: ctx.slug,
  });
  const lineBody = formatLineAboutBody({ text: pingBody, workPath });
  const { createShippedLine } = await import("@/lib/db/ii1-lines");
  const line = await createShippedLine({
    userId: input.actor.id,
    body: lineBody,
    expiryMode: "until_archived",
    visibility,
  });

  const recipients = ctx.memberIds.filter((id) => id && id !== input.actor.id);
  if (!recipients.length) return;

  const { notifyEngagementRecipient } = await import("@/lib/social/engagement-notify");
  await Promise.all(
    recipients.map((recipientId) =>
      notifyEngagementRecipient({
        recipientId,
        actorId: input.actor.id,
        kind: "line",
        targetId: line.id,
        targetKind: "line",
      }).catch(() => null),
    ),
  );
}

/** Post a Seal event to the vault group chain and Line lane. Never throws. */
export async function postVaultSealToGroupChain(input: VaultSealChainInput): Promise<void> {
  try {
    const meta = input.actor.user_metadata as Record<string, unknown> | undefined;
    const actorLabel =
      (typeof meta?.name === "string" && meta.name) ||
      (typeof meta?.full_name === "string" && meta.full_name) ||
      input.actor.email ||
      "Someone";
    const body = vaultSealChainPing({
      actorLabel: String(actorLabel),
      sheetKey: input.sheetKey,
      sealLabel: input.sealLabel,
      laneKey: input.laneKey,
    });
    const { createVaultChatMessage } = await import("@/lib/db/vault-chat");
    await createVaultChatMessage(input.projectId, input.actor, { body, notify: false }).catch(
      () => null,
    );
    await fanoutVaultSealLine(input, body).catch(() => null);
  } catch {
    // Seal API must still succeed if chat / Line / notify fail.
  }
}
