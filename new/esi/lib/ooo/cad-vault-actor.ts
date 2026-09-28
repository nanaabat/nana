import { headers } from "next/headers";
import { getCurrentUser, resolvePresentedUsers } from "@/lib/auth/session";
import { lookupDeviceLease, readDeviceLeaseHeader } from "@/lib/echo/device-lease";
import { studioUserFromPermit } from "@/lib/db/link-account";
import { getVaultLinkByVaultId } from "@/lib/db/ooo-vault-links";
import type { OooVaultLink } from "@/types/ooo-moment";
import type { User } from "@supabase/supabase-js";

/**
 * CAD Connect / Seal identity for Esi cloud.
 * A valid device permit is the account. Do not pick a second GoTrue user
 * by who owns more vaults. That split stopped new vaults showing in Time Machine.
 */
export async function resolveCadStudioUser(): Promise<{
  user: User | null;
  adoptFromUserId: string | null;
  deviceId: string | null;
}> {
  const presented = await resolvePresentedUsers();
  const ticket = presented.ticketUser;
  const lease = presented.leaseUser;
  const hdrs = await headers();
  const leaseToken = readDeviceLeaseHeader(hdrs);
  const leaseRow = leaseToken ? await lookupDeviceLease(leaseToken) : null;
  const deviceId = leaseRow?.device_id?.trim() || null;

  if (!ticket && !lease) {
    return { user: await getCurrentUser(), adoptFromUserId: null, deviceId };
  }

  const choice = studioUserFromPermit({
    ticketUserId: ticket?.id ?? null,
    leaseUserId: lease?.id ?? null,
  });
  if (!choice) return { user: ticket ?? lease, adoptFromUserId: null, deviceId };
  const picked = choice.accountUserId === lease?.id && lease ? lease : (ticket ?? lease);
  if (!picked) return { user: null, adoptFromUserId: null, deviceId };
  return {
    user: picked,
    adoptFromUserId: choice.adoptFromUserId,
    deviceId,
  };
}

/**
 * Authorize a CAD Seal/moment write against ooo_vault_links.
 * Accepts the studio actor OR any presented identity that owns the link
 * (JWT + lease can disagree; Connect already picked one).
 * Collaborators with write roles (owner / maintainer / contributor) also pass.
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
  if (ownerMatch) {
    return { ok: true, user: ownerMatch, link };
  }

  const { getProjectRole } = await import("@/lib/db/project-access");
  const { canGosSealVault } = await import("@/lib/projects/vault-membership");
  for (const candidate of candidates) {
    const role = await getProjectRole(link.esi_project_id, candidate.id);
    if (canGosSealVault(role)) {
      return { ok: true, user: candidate, link };
    }
  }

  return {
    ok: false,
    status: 403,
    code: "vault_not_linked",
    message: "Vault not linked to your account",
  };
}

/**
 * Authorize a CAD write to an Esi project (chronicle events, witness stills, display meshes).
 * Doud 1.8.16+ sends a device lease and often a live GoTrue ticket. They are not always
 * the same user. `getCurrentUser` keeps only the ticket, so moment uploads 404 when the
 * vault belongs to the permit. Either presented identity that can write the project passes.
 */
export async function requireCadProjectWrite(projectId: string): Promise<
  | { ok: true; user: User }
  | { ok: false; status: 401 | 404 | 500; message: string }
> {
  const id = projectId.trim();
  if (!id) {
    return { ok: false, status: 404, message: "Project not found" };
  }

  const presented = await resolvePresentedUsers();
  const studio = await resolveCadStudioUser();
  const seen = new Set<string>();
  const candidates: User[] = [];
  for (const user of [studio.user, presented.leaseUser, presented.ticketUser]) {
    if (!user?.id || seen.has(user.id)) continue;
    seen.add(user.id);
    candidates.push(user);
  }
  if (candidates.length === 0) {
    return { ok: false, status: 401, message: "Unauthorized" };
  }

  const { getProjectRole } = await import("@/lib/db/project-access");
  const { canOpenPr } = await import("@/lib/projects/vault-membership");
  let roleError: string | null = null;
  let resolved = 0;
  for (const candidate of candidates) {
    let role;
    try {
      role = await getProjectRole(id, candidate.id);
      resolved += 1;
    } catch (err) {
      roleError = err instanceof Error ? err.message : "Could not resolve vault access";
      continue;
    }
    if (canOpenPr(role)) return { ok: true, user: candidate };
  }
  if (resolved === 0 && roleError) {
    return { ok: false, status: 500, message: roleError };
  }
  return { ok: false, status: 404, message: "Project not found" };
}
