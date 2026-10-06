import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { syncMomentsToChronicle } from "@/lib/db/ooo-chronicle-bridge";
import { createProject } from "@/lib/db/projects";
import { projectLimitMessage, resolvePlanForUser } from "@/lib/billing/resolve-plan";
import { defaultVaultTitle } from "@/lib/ooo/default-vault-title";
import { listDeviceLeaseUserIds } from "@/lib/db/link-account";
import { env } from "@/config/env";
import type { OooVaultLink } from "@/types/ooo-moment";
import type { User } from "@supabase/supabase-js";

function projectUrl(projectId: string): string {
  return `${env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "")}/projects/${projectId}`;
}

export async function getVaultLinkByVaultId(vaultId: string): Promise<OooVaultLink | null> {
  const admin = createSupabaseServiceRoleClient();
  const supabase = admin ?? (await createSupabaseServerClient());
  const { data, error } = await supabase
    .from("ooo_vault_links")
    .select("vault_id, esi_project_id, owner_id, fork_parent_vault_id")
    .eq("vault_id", vaultId)
    .maybeSingle();

  if (error || !data) return null;
  return {
    vault_id: String(data.vault_id),
    esi_project_id: String(data.esi_project_id),
    owner_id: String(data.owner_id),
    esi_project_url: projectUrl(String(data.esi_project_id)),
    fork_parent_vault_id: data.fork_parent_vault_id as string | null,
  };
}

export async function getVaultLinkByProjectId(projectId: string): Promise<OooVaultLink | null> {
  // Prefer service role so Zip / fork of another account's vault can resolve the parent link
  // (ooo_vault_links RLS is owner-only).
  const admin = createSupabaseServiceRoleClient();
  const supabase = admin ?? (await createSupabaseServerClient());
  const { data, error } = await supabase
    .from("ooo_vault_links")
    .select("vault_id, esi_project_id, owner_id, fork_parent_vault_id")
    .eq("esi_project_id", projectId)
    .maybeSingle();

  if (error || !data) return null;
  return {
    vault_id: String(data.vault_id),
    esi_project_id: String(data.esi_project_id),
    owner_id: String(data.owner_id),
    esi_project_url: projectUrl(String(data.esi_project_id)),
    fork_parent_vault_id: data.fork_parent_vault_id as string | null,
  };
}

export async function listVaultLinksForUser(userId: string): Promise<OooVaultLink[]> {
  const supabase = await createSupabaseServerClient();
  const admin = createSupabaseServiceRoleClient();
  const client = admin ?? supabase;

  const { data: owned, error: ownedErr } = await client
    .from("ooo_vault_links")
    .select("vault_id, esi_project_id, owner_id, fork_parent_vault_id")
    .eq("owner_id", userId);

  if (ownedErr || !owned) {
    // fall through to collaborator path with empty owned
  }

  const byVault = new Map<string, OooVaultLink>();
  for (const row of owned ?? []) {
    byVault.set(String(row.vault_id), {
      vault_id: String(row.vault_id),
      esi_project_id: String(row.esi_project_id),
      owner_id: String(row.owner_id),
      esi_project_url: projectUrl(String(row.esi_project_id)),
      fork_parent_vault_id: row.fork_parent_vault_id as string | null,
      membership_role: "owner",
    });
  }

  const { data: collabRows, error: collabErr } = await client
    .from("project_collaborators")
    .select("project_id, role")
    .eq("user_id", userId);

  if (!collabErr && collabRows?.length) {
    const projectIds = [
      ...new Set(
        collabRows.map((r) => String(r.project_id || "").trim()).filter(Boolean)
      ),
    ];
    const roleByProject = new Map<string, string>();
    for (const row of collabRows) {
      const pid = String(row.project_id || "").trim();
      const role = String(row.role || "").trim();
      if (pid && role) roleByProject.set(pid, role);
    }
    if (projectIds.length > 0) {
      const { data: collabLinks } = await client
        .from("ooo_vault_links")
        .select("vault_id, esi_project_id, owner_id, fork_parent_vault_id")
        .in("esi_project_id", projectIds);
      for (const row of collabLinks ?? []) {
        const vaultId = String(row.vault_id);
        if (byVault.has(vaultId)) continue;
        const esiId = String(row.esi_project_id);
        byVault.set(vaultId, {
          vault_id: vaultId,
          esi_project_id: esiId,
          owner_id: String(row.owner_id),
          esi_project_url: projectUrl(esiId),
          fork_parent_vault_id: row.fork_parent_vault_id as string | null,
          membership_role: roleByProject.get(esiId) || "contributor",
        });
      }
    }
  }

  const listed = [...byVault.values()].map((row) =>
    row.membership_role
      ? row
      : { ...row, membership_role: row.owner_id === userId ? "owner" : row.membership_role },
  );
  return attachProjectTitles(client, listed);
}

async function attachProjectTitles(
  client: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  links: OooVaultLink[],
): Promise<OooVaultLink[]> {
  const ids = [
    ...new Set(links.map((l) => l.esi_project_id).filter(Boolean)),
  ];
  if (ids.length === 0) return links;

  const { data: projects } = await client
    .from("projects")
    .select("id, title")
    .in("id", ids);

  const titles = new Map<string, string>();
  for (const row of projects ?? []) {
    const id = String((row as { id?: string }).id ?? "");
    const title = String((row as { title?: string | null }).title ?? "").trim();
    if (id && title) titles.set(id, title);
  }

  return links.map((link) => ({
    ...link,
    title: titles.get(link.esi_project_id) ?? link.title ?? null,
  }));
}

/**
 * Sync vault display title from Rhino/Desk.
 * Never overwrite an existing real vault name with a reconnect filename stem
 * (that made vault naming finicky across Rhino ↔ Desk ↔ web).
 */
export async function syncVaultProjectTitle(
  userId: string,
  projectId: string,
  title?: string | null,
  options?: { force?: boolean },
): Promise<void> {
  const next = defaultVaultTitle(title);
  if (!next || next === "Untitled vault") return;

  const admin = createSupabaseServiceRoleClient();
  const client = admin ?? (await createSupabaseServerClient());

  if (!options?.force) {
    const { data: row } = await client
      .from("projects")
      .select("title")
      .eq("id", projectId)
      .maybeSingle();
    const current = String((row as { title?: string | null } | null)?.title || "").trim();
    if (current && current !== "Untitled vault" && current !== next) {
      // Keep Desk/web name; Rhino Rename uses PATCH /projects (force path) instead.
      return;
    }
  }

  const { error } = await client
    .from("projects")
    .update({ title: next, updated_at: new Date().toISOString() })
    .eq("id", projectId)
    .eq("owner_id", userId);

  if (error) throw new Error(error.message);
}

/**
 * Move one vault from the other identity presented on this Connect
 * (device lease or a stale bearer) onto the account Time Machine already lists.
 * Does not touch any other vault.
 */
export async function reassignVaultOwner(
  projectId: string,
  fromUserId: string,
  toUserId: string,
): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  const now = new Date().toISOString();
  const { error: projErr } = await admin
    .from("projects")
    .update({ owner_id: toUserId, updated_at: now })
    .eq("id", projectId)
    .eq("owner_id", fromUserId);
  if (projErr) throw new Error(projErr.message);

  const { error: linkErr } = await admin
    .from("ooo_vault_links")
    .update({ owner_id: toUserId, updated_at: now })
    .eq("esi_project_id", projectId)
    .eq("owner_id", fromUserId);
  if (linkErr) throw new Error(linkErr.message);

  await admin
    .from("ooo_events")
    .update({ actor_user_id: toUserId })
    .eq("project_id", projectId)
    .eq("actor_user_id", fromUserId);
}

/** Bind OOO vault to Esi project creates Esi project on first connect from Rhino. */
export async function linkVaultToEsiProject(
  user: User,
  input: {
    vault_id: string;
    title?: string;
    fork_parent_vault_id?: string | null;
    /** Other auth user on this same Connect. Only this vault may move onto `user`. */
    adoptFromUserId?: string | null;
    /** Echo device id so a mis-owned link on this CAD host can move onto the studio account. */
    deviceId?: string | null;
  }
): Promise<OooVaultLink> {
  const vaultId = input.vault_id.trim();
  if (!vaultId) throw new Error("vault_id required");

  const existing = await getVaultLinkByVaultId(vaultId);
  if (existing) {
    if (existing.owner_id !== user.id) {
      // Invited teammate: keep the owner's link (GitHub/Adobe style). Never steal ownership.
      const { getProjectRole } = await import("@/lib/db/project-access");
      const { canReadProject } = await import("@/lib/projects/vault-membership");
      const memberRole = await getProjectRole(existing.esi_project_id, user.id);
      if (canReadProject(memberRole)) {
        // Person, team, or company invitee: keep the owner's vault and stamp
        // the invitee's role so CAD reconnects onto @handle, not main.
        return { ...existing, membership_role: memberRole };
      }

      const fromId = input.adoptFromUserId?.trim() || "";
      const deviceId = input.deviceId?.trim() || "";
      const canAdoptPresented = Boolean(fromId && existing.owner_id === fromId);
      const deviceTenants = deviceId ? await listDeviceLeaseUserIds(deviceId) : [];
      const canAdoptCoTenant =
        !canAdoptPresented
        && Boolean(deviceId)
        && deviceTenants.includes(existing.owner_id);
      if (!canAdoptPresented && !canAdoptCoTenant) {
        throw new Error("Vault linked to another account");
      }
      await reassignVaultOwner(existing.esi_project_id, existing.owner_id, user.id);
      existing.owner_id = user.id;
    }
    // Fill empty/Untitled only - do not stomp BAN with LAND.3dm stem on OooConnect.
    // Owner reconnect only; collaborators must not rename the shared vault.
    await syncVaultProjectTitle(user.id, existing.esi_project_id, input.title, {
      force: false,
    }).catch(() => {});
    return { ...existing, membership_role: "owner" };
  }

  const title = defaultVaultTitle(input.title);
  const createdResult = await createProject(user, {
    title,
    visibility: "private",
    serviceRole: true,
    canonicalVaultId: vaultId,
    forkParentVaultId: input.fork_parent_vault_id ?? null,
  });
  if ("limitReached" in createdResult) {
    const plan = await resolvePlanForUser(user.id, user.email);
    throw new Error(projectLimitMessage(plan));
  }
  const created = createdResult.project;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  let link = await getVaultLinkByProjectId(created.id);
  if (!link) {
    const { error } = await admin.from("ooo_vault_links").insert({
      vault_id: vaultId,
      esi_project_id: created.id,
      owner_id: user.id,
      fork_parent_vault_id: input.fork_parent_vault_id ?? null,
    });
    if (error) throw new Error(error.message);
    link = {
      vault_id: vaultId,
      esi_project_id: created.id,
      owner_id: user.id,
      esi_project_url: projectUrl(created.id),
      fork_parent_vault_id: input.fork_parent_vault_id ?? null,
    };
  } else if (link.vault_id !== vaultId) {
    const { error } = await admin
      .from("ooo_vault_links")
      .update({
        vault_id: vaultId,
        fork_parent_vault_id: input.fork_parent_vault_id ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq("esi_project_id", created.id)
      .eq("owner_id", user.id);
    if (error) throw new Error(error.message);
    link = {
      ...link,
      vault_id: vaultId,
      fork_parent_vault_id: input.fork_parent_vault_id ?? null,
    };
  }

  const { ensureProjectGenesisEvent } = await import("@/lib/db/ooo-chronicle");
  await ensureProjectGenesisEvent(created.id, user.id, title);

  return { ...link, membership_role: "owner" };
}
