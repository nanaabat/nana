import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { getProjectById, loadForkParentProject } from "@/lib/db/projects";
import { getProjectRole } from "@/lib/db/project-access";
import { getVaultLinkByProjectId } from "@/lib/db/ooo-vault-links";
import { resolveOooCoreEndpoint } from "@/lib/ooo/session";
import { mintOooCoreToken } from "@/lib/ooo/core-token";

export type ZipStatus = "open" | "accepted" | "declined" | "conflicted";

export type ZipRequestRow = {
  id: string;
  child_project_id: string;
  parent_project_id: string;
  proposed_by: string;
  status: ZipStatus;
  title: string | null;
  note: string | null;
  child_vault_id: string | null;
  parent_vault_id: string | null;
  core_zip_id: string | null;
  child_head_record_id: string | null;
  parent_base_record_id: string | null;
  result_tip_state_id: string | null;
  created_at: string;
  resolved_at: string | null;
  resolved_by: string | null;
  child_title?: string;
  parent_title?: string;
};

function missing(message: string): boolean {
  return /esi_zip_requests|does not exist|relation/i.test(message);
}

function mapRow(row: Record<string, unknown>): ZipRequestRow {
  return {
    id: String(row.id),
    child_project_id: String(row.child_project_id),
    parent_project_id: String(row.parent_project_id),
    proposed_by: String(row.proposed_by),
    status: String(row.status) as ZipStatus,
    title: row.title != null ? String(row.title) : null,
    note: row.note != null ? String(row.note) : null,
    child_vault_id: row.child_vault_id != null ? String(row.child_vault_id) : null,
    parent_vault_id: row.parent_vault_id != null ? String(row.parent_vault_id) : null,
    core_zip_id: row.core_zip_id != null ? String(row.core_zip_id) : null,
    child_head_record_id:
      row.child_head_record_id != null ? String(row.child_head_record_id) : null,
    parent_base_record_id:
      row.parent_base_record_id != null ? String(row.parent_base_record_id) : null,
    result_tip_state_id:
      row.result_tip_state_id != null ? String(row.result_tip_state_id) : null,
    created_at: String(row.created_at),
    resolved_at: row.resolved_at != null ? String(row.resolved_at) : null,
    resolved_by: row.resolved_by != null ? String(row.resolved_by) : null,
  };
}

/** Best-effort write to OOO Core zips.json on the parent vault. */
async function tryCoreCreateZip(input: {
  parentVaultId: string;
  childVaultId: string | null;
  title?: string | null;
  note?: string | null;
  childHead?: string | null;
  parentBase?: string | null;
  coreToken?: string | null;
}): Promise<string | null> {
  const endpoint = resolveOooCoreEndpoint();
  if (!endpoint || !input.parentVaultId) return null;
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    const token = input.coreToken || mintOooCoreToken("esi-zip");
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(`${endpoint}/v1/projects/${encodeURIComponent(input.parentVaultId)}/zips`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        kind: "cross_vault",
        source_project_id: input.childVaultId,
        child_timeline_id: "tl_main",
        parent_timeline_id: "tl_main",
        child_head: input.childHead,
        parent_base: input.parentBase,
        title: input.title,
        note: input.note,
      }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { id?: string };
    return json.id ?? null;
  } catch {
    return null;
  }
}

export async function proposeZip(opts: {
  userId: string;
  childProjectId: string;
  title?: string;
  note?: string;
  childHeadRecordId?: string | null;
  parentBaseRecordId?: string | null;
  coreToken?: string | null;
}): Promise<{ zip?: ZipRequestRow; error?: string }> {
  const child = await getProjectById(opts.childProjectId, opts.userId);
  if (!child) return { error: "Vault not found" };
  if (!child.fork_parent_id) {
    return { error: "Only forked vaults can Zip back to a parent" };
  }

  const role = await getProjectRole(opts.childProjectId, opts.userId);
  if (!role || role === "none" || role === "viewer") return { error: "Forbidden" };

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { error: "Database unavailable" };

  const { data: openZip } = await admin
    .from("esi_zip_requests")
    .select("id, status")
    .eq("child_project_id", opts.childProjectId)
    .eq("status", "open")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (openZip?.id) {
    return { error: "A Zip is already pending on this fork. Wait for the parent to accept or decline." };
  }

  const parentId = child.fork_parent_id;
  // Parent is often another account's public vault after Explore fork.
  // getProjectById is owner-scoped and would falsely return "Parent vault not found".
  const parent = await loadForkParentProject(parentId);
  if (!parent) return { error: "Parent vault not found" };

  const childLink = await getVaultLinkByProjectId(opts.childProjectId).catch(() => null);
  const parentLink = await getVaultLinkByProjectId(parentId).catch(() => null);

  const coreZipId = await tryCoreCreateZip({
    parentVaultId: parentLink?.vault_id ?? "",
    childVaultId: childLink?.vault_id ?? null,
    title: opts.title,
    note: opts.note,
    childHead: opts.childHeadRecordId,
    parentBase: opts.parentBaseRecordId,
    coreToken: opts.coreToken,
  });

  const { data, error } = await admin
    .from("esi_zip_requests")
    .insert({
      child_project_id: opts.childProjectId,
      parent_project_id: parentId,
      proposed_by: opts.userId,
      status: "open",
      title: opts.title?.trim() || `Zip · ${child.title}`,
      note: opts.note?.trim() || null,
      child_vault_id: childLink?.vault_id ?? null,
      parent_vault_id: parentLink?.vault_id ?? null,
      core_zip_id: coreZipId,
      child_head_record_id: opts.childHeadRecordId ?? null,
      parent_base_record_id: opts.parentBaseRecordId ?? null,
    })
    .select("*")
    .single();

  if (error) {
    if (missing(error.message)) {
      return { error: "Zip table missing — apply migration 20260721140000_esi_zip_requests.sql" };
    }
    return { error: error.message };
  }

  return {
    zip: {
      ...mapRow(data as Record<string, unknown>),
      child_title: child.title,
      parent_title: parent.title,
    },
  };
}

export async function listZipsForProject(
  projectId: string,
  userId: string,
  role: "incoming" | "outgoing" | "both" = "both",
): Promise<ZipRequestRow[]> {
  const access = await getProjectRole(projectId, userId);
  if (!access || access === "none") return [];

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  let query = admin.from("esi_zip_requests").select("*").order("created_at", { ascending: false });
  if (role === "incoming") query = query.eq("parent_project_id", projectId);
  else if (role === "outgoing") query = query.eq("child_project_id", projectId);
  else query = query.or(`parent_project_id.eq.${projectId},child_project_id.eq.${projectId}`);

  const { data, error } = await query.limit(50);
  if (error) {
    if (missing(error.message)) return [];
    throw new Error(error.message);
  }

  const rows = (data ?? []).map((r) => mapRow(r as Record<string, unknown>));
  return rows;
}

/** Latest Zip status per child fork project (newest request wins). */
export async function mapLatestZipStatusByChildProject(
  childProjectIds: string[],
): Promise<Map<string, ZipStatus>> {
  const unique = [...new Set(childProjectIds.filter(Boolean))];
  const out = new Map<string, ZipStatus>();
  if (unique.length === 0) return out;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return out;

  const { data, error } = await admin
    .from("esi_zip_requests")
    .select("child_project_id, status, created_at")
    .in("child_project_id", unique)
    .order("created_at", { ascending: false });

  if (error) {
    if (missing(error.message)) return out;
    throw new Error(error.message);
  }

  for (const row of data ?? []) {
    const id = String((row as { child_project_id: string }).child_project_id);
    if (!out.has(id)) {
      out.set(id, String((row as { status: string }).status) as ZipStatus);
    }
  }
  return out;
}

export async function resolveZip(opts: {
  userId: string;
  zipId: string;
  status: "accepted" | "declined" | "conflicted";
}): Promise<{ zip?: ZipRequestRow; error?: string }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { error: "Database unavailable" };

  const { data: existing, error: loadErr } = await admin
    .from("esi_zip_requests")
    .select("*")
    .eq("id", opts.zipId)
    .maybeSingle();

  if (loadErr) {
    if (missing(loadErr.message)) {
      return { error: "Zip table missing — apply migration on prod" };
    }
    return { error: loadErr.message };
  }
  if (!existing) return { error: "Zip not found" };

  const row = mapRow(existing as Record<string, unknown>);
  if (row.status !== "open") return { error: "Zip is already resolved" };

  const parentRole = await getProjectRole(row.parent_project_id, opts.userId);
  if (parentRole !== "owner" && parentRole !== "maintainer") {
    return { error: "Only the parent vault can accept or decline a Zip" };
  }

  // Accept v1: mark accepted + tip lineage note on parent (full Core marriage lands via Rhino).
  let tipStateId: string | null = null;
  if (opts.status === "accepted") {
    const tip = await writeZipAcceptedTip({
      parentProjectId: row.parent_project_id,
      childProjectId: row.child_project_id,
      userId: opts.userId,
      zipId: row.id,
      title: row.title,
    });
    tipStateId = tip;
  }

  if (row.parent_vault_id && row.core_zip_id) {
    await tryCorePatchZip(row.parent_vault_id, row.core_zip_id, opts.status);
  }

  const { data, error } = await admin
    .from("esi_zip_requests")
    .update({
      status: opts.status,
      resolved_at: new Date().toISOString(),
      resolved_by: opts.userId,
      result_tip_state_id: tipStateId,
    })
    .eq("id", opts.zipId)
    .select("*")
    .single();

  if (error) return { error: error.message };
  return { zip: mapRow(data as Record<string, unknown>) };
}

async function tryCorePatchZip(parentVaultId: string, coreZipId: string, status: string) {
  const endpoint = resolveOooCoreEndpoint();
  if (!endpoint) return;
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
  const token = mintOooCoreToken("esi-zip");
  if (token) headers.Authorization = `Bearer ${token}`;
  await fetch(
      `${endpoint}/v1/projects/${encodeURIComponent(parentVaultId)}/zips/${encodeURIComponent(coreZipId)}`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({ status }),
      },
    );
  } catch {
    /* best-effort */
  }
}

async function writeZipAcceptedTip(opts: {
  parentProjectId: string;
  childProjectId: string;
  userId: string;
  zipId: string;
  title: string | null;
}): Promise<string | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  // Parent owner accepting a Zip does not own the child; load title via service role.
  let childTitle: string | null = null;
  const { data: childRow } = await admin
    .from("projects")
    .select("title")
    .eq("id", opts.childProjectId)
    .maybeSingle();
  if (childRow && typeof (childRow as { title?: unknown }).title === "string") {
    childTitle = String((childRow as { title: string }).title);
  }
  const message = `Zip accepted · ${opts.title || childTitle || "fork"} rejoined`;

  const { data: tip, error } = await admin
    .from("states")
    .insert({
      project_id: opts.parentProjectId,
      created_by: opts.userId,
      state_type: "commit",
      commit_message: message.slice(0, 500),
      current: true,
      source: "web_manual",
      lineage_type: "rejoins_from",
      branch_name: "main",
    })
    .select("id")
    .single();

  if (error || !tip) return null;

  // Clear other current flags on parent
  await admin
    .from("states")
    .update({ current: false })
    .eq("project_id", opts.parentProjectId)
    .neq("id", tip.id);

  return String(tip.id);
}
