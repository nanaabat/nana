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

/** Same rule as scripts/claim-rhino-work-vault.mjs — the account that owns LAD on Time Machine. */
export async function resolveLadStudioOwnerId(): Promise<string | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data: ladRows, error } = await admin.from("projects").select("owner_id").eq("title", "LAD");
  if (error || !ladRows?.length) return null;
  let best: string | null = null;
  let bestCount = -1;
  for (const row of ladRows) {
    const ownerId = String((row as { owner_id?: string }).owner_id || "").trim();
    if (!ownerId) continue;
    const n = await countOwnedProjects(ownerId);
    if (n > bestCount) {
      bestCount = n;
      best = ownerId;
    }
  }
  return best;
}

/** When Rhino links with only a device lease, put the vault on the LAD Time Machine account. */
export function pickTimeMachineOwner(input: {
  presentedUserId: string;
  ladOwnerId: string | null;
  presentedProjectCount: number;
  ladProjectCount: number;
}): string {
  const presented = input.presentedUserId.trim();
  const lad = input.ladOwnerId?.trim() || null;
  if (!presented) return lad ?? presented;
  if (!lad || presented === lad) return presented;
  if (input.presentedProjectCount < input.ladProjectCount) return lad;
  return presented;
}

export async function preferTimeMachineOwner(presentedUserId: string): Promise<string> {
  const presented = presentedUserId.trim();
  if (!presented) return presented;
  const ladOwnerId = await resolveLadStudioOwnerId();
  if (!ladOwnerId) return presented;
  const [presentedProjectCount, ladProjectCount] = await Promise.all([
    countOwnedProjects(presented),
    countOwnedProjects(ladOwnerId),
  ]);
  return pickTimeMachineOwner({
    presentedUserId: presented,
    ladOwnerId,
    presentedProjectCount,
    ladProjectCount,
  });
}
