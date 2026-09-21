import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

/**
 * Rhino sends a GoTrue bearer and/or a device lease. Those can be two auth users
 * on the same PC (stale parking permit vs the tryesi login that owns LAD, PLUS, …).
 * Time Machine lists projects for the browser user, so the link must use that account.
 */
export function chooseStudioAccount(input: {
  ticketUserId: string | null;
  leaseUserId: string | null;
  ticketProjectCount: number;
  leaseProjectCount: number;
}): { accountUserId: string; adoptFromUserId: string | null } | null {
  const ticket = input.ticketUserId?.trim() || null;
  const lease = input.leaseUserId?.trim() || null;
  if (!ticket && !lease) return null;
  if (!lease || lease === ticket) return { accountUserId: ticket!, adoptFromUserId: null };
  if (!ticket) return { accountUserId: lease, adoptFromUserId: null };

  const ticketCount = Number.isFinite(input.ticketProjectCount) ? input.ticketProjectCount : 0;
  const leaseCount = Number.isFinite(input.leaseProjectCount) ? input.leaseProjectCount : 0;

  if (leaseCount > ticketCount) {
    return { accountUserId: lease, adoptFromUserId: ticket };
  }
  if (ticketCount > leaseCount) {
    return { accountUserId: ticket, adoptFromUserId: lease };
  }
  // Tie: keep the GoTrue login and do not move an existing vault.
  return { accountUserId: ticket, adoptFromUserId: null };
}

export async function countOwnedProjects(userId: string): Promise<number> {
  const id = userId.trim();
  if (!id) return 0;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return 0;
  const { count, error } = await admin
    .from("projects")
    .select("id", { count: "exact", head: true })
    .eq("owner_id", id);
  if (error) return 0;
  return count ?? 0;
}
