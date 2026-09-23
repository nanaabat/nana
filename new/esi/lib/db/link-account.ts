import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

/**
 * Who owns a vault created from Dood.
 * The device permit is the account. A GoTrue ticket on the same request must not
 * win, even if that ticket owns more projects. That vote hid new vaults from
 * Time Machine after the permit was already valid.
 * Before a permit exists (first Dood sign-in), the ticket is the account.
 * If this vault was just written to the ticket user, adopt it onto the permit.
 */
export function studioUserFromPermit(input: {
  ticketUserId: string | null;
  leaseUserId: string | null;
}): { accountUserId: string; adoptFromUserId: string | null } | null {
  const ticket = input.ticketUserId?.trim() || null;
  const lease = input.leaseUserId?.trim() || null;
  if (lease) {
    return {
      accountUserId: lease,
      adoptFromUserId: ticket && ticket !== lease ? ticket : null,
    };
  }
  if (ticket) return { accountUserId: ticket, adoptFromUserId: null };
  return null;
}

/**
 * Legacy helper. Vault creates use studioUserFromPermit.
 * Do not use project counts to pick an owner.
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

/** Pick the auth user on this physical device who already owns the most vaults (Time Machine account). */
export function pickHeavierVaultOwner(input: {
  presentedUserId: string;
  candidateUserIds: string[];
  countsByUserId: Map<string, number>;
}): string {
  const presented = input.presentedUserId.trim();
  if (!presented) return presented;
  let best = presented;
  let bestCount = input.countsByUserId.get(presented) ?? 0;
  for (const id of input.candidateUserIds) {
    const trimmed = id.trim();
    if (!trimmed) continue;
    const n = input.countsByUserId.get(trimmed) ?? 0;
    if (n > bestCount) {
      best = trimmed;
      bestCount = n;
    }
  }
  return best;
}

/** All auth users that ever parked a device lease on this CAD host id (same PC). */
export async function listDeviceLeaseUserIds(deviceId: string): Promise<string[]> {
  const id = deviceId.trim();
  if (!id) return [];
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("echo_device_leases")
    .select("user_id")
    .eq("device_id", id);
  if (error || !data?.length) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const row of data) {
    const uid = String((row as { user_id?: string }).user_id || "").trim();
    if (!uid || seen.has(uid)) continue;
    seen.add(uid);
    out.push(uid);
  }
  return out;
}

/**
 * When Rhino links with only a device lease, prefer the co-tenant on this machine
 * who already owns more vaults (usually the tryesi browser login).
 */
export async function preferHeavierOwnerOnDevice(
  presentedUserId: string,
  deviceId: string | null | undefined,
): Promise<string> {
  const presented = presentedUserId.trim();
  if (!presented) return presented;
  const coTenants = await listDeviceLeaseUserIds(String(deviceId || "").trim());
  const candidates = coTenants.length > 0 ? coTenants : [presented];
  if (!candidates.includes(presented)) candidates.push(presented);
  const counts = new Map<string, number>();
  await Promise.all(
    candidates.map(async (uid) => {
      counts.set(uid, await countOwnedProjects(uid));
    }),
  );
  return pickHeavierVaultOwner({ presentedUserId: presented, candidateUserIds: candidates, countsByUserId: counts });
}
