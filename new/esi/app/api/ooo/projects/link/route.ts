import { headers } from "next/headers";
import { getCurrentUser, resolvePresentedUsers } from "@/lib/auth/session";
import { lookupDeviceLease, readDeviceLeaseHeader } from "@/lib/echo/device-lease";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireOooBetaAccess } from "@/lib/billing/require-ooo-beta-access";
import {
  chooseStudioAccount,
  countOwnedProjects,
  preferHeavierOwnerOnDevice,
} from "@/lib/db/link-account";
import { syncMomentsToChronicle } from "@/lib/db/ooo-chronicle-bridge";
import { linkVaultToEsiProject } from "@/lib/db/ooo-vault-links";
import { mintOooCoreTokenV2 } from "@/lib/ooo/core-token";
import { listMistVaultGrantsForUser } from "@/lib/ooo/mist-grants";
import type { User } from "@supabase/supabase-js";

async function studioLinkActor(): Promise<{ user: User | null; adoptFromUserId: string | null }> {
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

export async function POST(request: Request) {
  const actor = await studioLinkActor();
  const user = actor.user;
  const access = await requireOooBetaAccess(request, user?.id ?? null, user?.email);
  if (!access.ok) return access.response;
  let body: { vault_id?: string; title?: string; fork_parent_vault_id?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  const vaultId = body.vault_id?.trim();
  if (!vaultId) {
    return jsonError(request, 400, { code: "vault_required", message: "vault_id required" });
  }

  try {
    const link = await linkVaultToEsiProject(user!, {
      vault_id: vaultId,
      title: body.title,
      fork_parent_vault_id: body.fork_parent_vault_id ?? null,
      adoptFromUserId: actor.adoptFromUserId,
    });
    await syncMomentsToChronicle(link.esi_project_id, user!.id).catch(() => 0);
    // Mint after link row exists so Rhino can write tl_main immediately (no stale /session race).
    const vaultGrants = await listMistVaultGrantsForUser(user!.id);
    const core_token = mintOooCoreTokenV2(user!.id, vaultGrants) ?? undefined;
    return jsonOk(request, { ...link, ...(core_token ? { core_token } : {}) });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "link_failed";
    return jsonError(request, 400, { code: "link_failed", message: msg });
  }
}
