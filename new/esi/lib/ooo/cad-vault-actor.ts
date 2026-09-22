import { headers } from "next/headers";
import { getCurrentUser, resolvePresentedUsers } from "@/lib/auth/session";
import { lookupDeviceLease, readDeviceLeaseHeader } from "@/lib/echo/device-lease";
import {
  chooseStudioAccount,
  countOwnedProjects,
  preferHeavierOwnerOnDevice,
} from "@/lib/db/link-account";
import { getVaultLinkByVaultId } from "@/lib/db/ooo-vault-links";
import type { OooVaultLink } from "@/types/ooo-moment";
import type { User } from "@supabase/supabase-js";

/**
 * Same account pick as POST /api/ooo/projects/link.
 * Seal / moment mirrors must use this identity, not raw getCurrentUser (JWT-first),
 * or CAD writes 403 while Connect already linked under the Time Machine account.
 */
export async function resolveCadStudioUser(): Promise<{
  user: User | null;
  adoptFromUserId: string | null;
}> {
  const presented = await resolvePresentedUsers();
  const ticket = presented.ticketUser;
  const lease = presented.leaseUser;
  if (!ticket && !lease) {
    return { user: await getCurrentUser(), adoptFromUserId: null };
  }
  const [ticketProjectCount, leaseProjectCount] = await Promise.all([
    ticket ? countOwnedProjects(ticket.id) : Promise.resolve(0),
    lease ? countOwnedProjects(lease.id) : Promise.resolve(0),
  ]);
  const choice = chooseStudioAccount({
    ticketUserId: ticket?.id ?? null,
    leaseUserId: lease?.id ?? null,
    ticketProjectCount,
    leaseProjectCount,
  });
  if (!choice) return { user: ticket ?? lease, adoptFromUserId: null };
  const picked = choice.accountUserId === lease?.id && lease ? lease : (ticket ?? lease);
  if (!picked) return { user: null, adoptFromUserId: null };
  let user: User = picked;
  let adoptFromUserId = choice.adoptFromUserId;
  const hdrs = await headers();
  const leaseToken = readDeviceLeaseHeader(hdrs);
  const leaseRow = leaseToken ? await lookupDeviceLease(leaseToken) : null;
  const preferredId = await preferHeavierOwnerOnDevice(user.id, leaseRow?.device_id);
  if (preferredId !== user.id) {
    adoptFromUserId = adoptFromUserId ?? user.id;
    user = { ...user, id: preferredId } as User;
  }
  return { user, adoptFromUserId };
}

/**
 * Authorize a CAD Seal/moment write against ooo_vault_links.
 * Accepts the studio actor OR any presented identity that owns the link
 * (JWT + lease can disagree; Connect already picked one).
 */
export async function requireCadVaultLink(vaultId: string): Promise<
  | { ok: true; user: User; link: OooVaultLink }
  | { ok: false; status: 401 | 403; code: string; message: string }
> {
  const id = vaultId.trim();
  if (!id) {
    return {
      ok: false,
      status: 403,
      code: "vault_required",
      message: "vault_id required",
    };
  }

  const presented = await resolvePresentedUsers();
  const studio = await resolveCadStudioUser();
  const candidates = [studio.user, presented.ticketUser, presented.leaseUser].filter(
    (u): u is User => Boolean(u?.id),
  );
  if (candidates.length === 0) {
    return {
      ok: false,
      status: 401,
      code: "unauthorized",
      message: "Sign in first",
    };
  }

  const link = await getVaultLinkByVaultId(id);
  if (!link) {
    return {
      ok: false,
      status: 403,
      code: "vault_not_linked",
      message: "Connect in Rhino first; vault must be linked to your Esi project",
    };
  }

  const ownerMatch = candidates.find((u) => u.id === link.owner_id);
  if (!ownerMatch) {
    return {
      ok: false,
      status: 403,
      code: "vault_not_linked",
      message: "Vault not linked to your account",
    };
  }

  return { ok: true, user: ownerMatch, link };
}
