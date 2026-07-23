import { resolvePlanForUser } from "@/lib/billing/resolve-plan";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { PlanSlug } from "@/types/user";

/**
 * Plan that gates vault collaboration seats and team chat.
 * Always the vault owner's plan (not the acting collaborator's).
 * Looks up owner email via service role when the actor is not the owner
 * so staff/email-based plan detection still works for shared vaults.
 */
export async function resolveVaultOwnerPlan(
  ownerId: string,
  actor: { id: string; email?: string | null }
): Promise<PlanSlug> {
  if (ownerId === actor.id) return resolvePlanForUser(ownerId, actor.email);
  const admin = createSupabaseServiceRoleClient();
  let ownerEmail: string | null = null;
  if (admin) {
    try {
      const { data } = await admin.auth.admin.getUserById(ownerId);
      ownerEmail = data.user?.email ?? null;
    } catch {
      ownerEmail = null;
    }
  }
  return resolvePlanForUser(ownerId, ownerEmail);
}
