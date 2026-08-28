/**
 * Phase 2: Seal → vault group chain → Line lane → notifications.
 *
 * Hook site: `app/api/gos/seal/route.ts` inside `respond()` after `createGosMoment`.
 *
 * Flow:
 * 1. Build ping via `vaultSealChainPing()` in `lib/projects/line.ts`.
 * 2. Post to vault group chain via `createVaultChatMessage(projectId, user, { body })`.
 * 3. Optionally ship a public Line with vault work ref for Line lane feed
 *    (`createShippedLine` in `lib/db/ii1-lines.ts`) when vault visibility allows.
 * 4. Fan-out in-app + browser notifications to collaborators
 *    (extend `lib/social/dm-notify.ts` or add vault-chain notify helper).
 *
 * Pinup open/fold already post to vault chat; mirror that fire-and-forget pattern here.
 */

import type { User } from "@supabase/supabase-js";
import { vaultSealChainPing } from "@/lib/projects/line";

export type VaultSealChainInput = {
  projectId: string;
  actor: User;
  sheetKey: string;
  sealLabel?: string | null;
  laneKey?: string | null;
};

/** Post a Seal event to the vault group chain (Phase 2 implementation). */
export async function postVaultSealToGroupChain(input: VaultSealChainInput): Promise<void> {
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
  await createVaultChatMessage(input.projectId, input.actor, { body }).catch(() => null);
  // Phase 2: createShippedLine + notify collaborators
}
