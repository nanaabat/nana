import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  vaultActivityBody,
  vaultActivityRecipients,
  type VaultActivityKind,
} from "@/lib/projects/vault-activity";

export async function recordVaultActivity(input: {
  projectId: string;
  kind: VaultActivityKind;
  actorId: string;
  pinupId?: string | null;
  vaultTitle?: string;
  pinupTitle?: string;
  actorLabel?: string;
  inviteeId?: string | null;
  pinupAuthorId?: string | null;
  ownerId?: string | null;
  maintainerIds?: string[];
  criticIds?: string[];
}): Promise<void> {
  try {
    const recipients = vaultActivityRecipients(input.kind, {
      actorId: input.actorId,
      inviteeId: input.inviteeId,
      pinupAuthorId: input.pinupAuthorId,
      ownerId: input.ownerId,
      maintainerIds: input.maintainerIds,
      criticIds: input.criticIds,
    });
    if (!recipients.length) return;
    const admin = createSupabaseServiceRoleClient();
    if (!admin) return;
    const body = vaultActivityBody(input.kind, {
      vaultTitle: input.vaultTitle,
      pinupTitle: input.pinupTitle,
      actorLabel: input.actorLabel,
    });
    const rows = recipients.map((recipient_id) => ({
      project_id: input.projectId,
      recipient_id,
      actor_id: input.actorId,
      kind: input.kind,
      pinup_id: input.pinupId || null,
      body,
    }));
    const { error } = await admin.from("esi_vault_activity").insert(rows);
    if (error && !/esi_vault_activity|does not exist|relation/i.test(error.message)) {
      console.error("[vault-activity]", error.message);
    }
  } catch (e) {
    console.error("[vault-activity]", e instanceof Error ? e.message : e);
  }
}
