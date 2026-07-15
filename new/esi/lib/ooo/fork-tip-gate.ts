import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { ForkHostPackageInput } from "@/lib/ooo/fork-package";

export async function resolveParentOooVaultId(parentProjectId: string): Promise<string | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data } = await admin
    .from("ooo_vault_links")
    .select("vault_id")
    .eq("esi_project_id", parentProjectId)
    .maybeSingle();
  if (!data || typeof (data as { vault_id?: string }).vault_id !== "string") return null;
  return String((data as { vault_id: string }).vault_id);
}

/**
 * Decide whether a fork may proceed without a CAD host_package.
 * Echo-linked vaults (ooo_vault_links) require a tip package for Open Exact.
 * Pure Esi vaults may fork when tip state_files exist (CAS tip).
 */
export async function resolveForkTipGate(input: {
  parentProjectId: string;
  hostPackage?: ForkHostPackageInput | null;
}): Promise<
  | { ok: true; mode: "host_package" | "esi_tip_file" | "empty_ok" }
  | { ok: false; error: string }
> {
  if (input.hostPackage?.tip_artifact?.content_hash?.trim() && input.hostPackage.tip_record_id?.trim()) {
    return { ok: true, mode: "host_package" };
  }

  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    // Without service role we cannot inspect tip files; allow own forks to proceed
    // when no host package (dev). Production always has service role.
    return { ok: true, mode: "empty_ok" };
  }

  const { data: link } = await admin
    .from("ooo_vault_links")
    .select("vault_id")
    .eq("esi_project_id", input.parentProjectId)
    .maybeSingle();

  const hasOooLink = Boolean(link && (link as { vault_id?: string }).vault_id);

  const { data: states } = await admin
    .from("states")
    .select("id")
    .eq("project_id", input.parentProjectId)
    .order("created_at", { ascending: false })
    .limit(1);

  const tipStateId =
    Array.isArray(states) && states.length > 0
      ? String((states[0] as { id: string }).id)
      : null;

  if (tipStateId) {
    const { data: files, error } = await admin
      .from("state_files")
      .select("sha256, mime_type, original_filename, file_size_bytes")
      .eq("state_id", tipStateId)
      .limit(20);
    if (!error && files && files.length > 0) {
      const tipFile = (files as Array<{
        sha256: string;
        mime_type: string;
        original_filename: string;
        file_size_bytes: number;
      }>).find((f) => {
        const name = (f.original_filename || "").toLowerCase();
        const mime = (f.mime_type || "").toLowerCase();
        return (
          name.endsWith(".3dm") ||
          name.endsWith(".rvt") ||
          name.endsWith(".ai") ||
          mime.includes("rhino") ||
          mime.includes("octet-stream")
        );
      });
      if (tipFile?.sha256) {
        return { ok: true, mode: "esi_tip_file" };
      }
    }
  }

  if (hasOooLink) {
    return {
      ok: false,
      error:
        "Fork needs the tip in Rhino for Open Exact (never hollow). "
        + "Run Fork from Echo in Rhino, or upload a tip file on Esi first.",
    };
  }

  // Pure Esi vault with no CAD tip: still allow chronicle fork (states may be empty).
  return { ok: true, mode: "empty_ok" };
}

/** Build a host-package-shaped tip from the latest CAD state_file when present. */
export async function tipHostPackageFromEsiFiles(
  parentProjectId: string
): Promise<ForkHostPackageInput | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const { data: states, error: sErr } = await admin
    .from("states")
    .select("id")
    .eq("project_id", parentProjectId)
    .order("created_at", { ascending: false })
    .limit(1);
  if (sErr || !states?.length) return null;
  const tipStateId = String((states[0] as { id: string }).id);

  const { data: files } = await admin
    .from("state_files")
    .select("sha256, mime_type, original_filename, file_size_bytes, storage_path")
    .eq("state_id", tipStateId)
    .limit(20);
  if (!files?.length) return null;

  const tipFile = (
    files as Array<{
      sha256: string;
      mime_type: string;
      original_filename: string;
      file_size_bytes: number;
      storage_path: string;
    }>
  ).find((f) => f.sha256?.trim());
  if (!tipFile) return null;

  const name = (tipFile.original_filename || "").toLowerCase();
  let host_tool = "esi";
  if (name.endsWith(".3dm")) host_tool = "rhino";
  else if (name.endsWith(".rvt")) host_tool = "revit";
  else if (name.endsWith(".ai")) host_tool = "illustrator";

  return {
    host_tool,
    tip_record_id: tipStateId,
    parent_vault_id: (await resolveParentOooVaultId(parentProjectId)) ?? undefined,
    tip_artifact: {
      content_type: tipFile.mime_type || "application/octet-stream",
      content_hash: tipFile.sha256.startsWith("sha256:")
        ? tipFile.sha256
        : `sha256:${tipFile.sha256}`,
      locator: tipFile.storage_path,
      byte_length: tipFile.file_size_bytes,
    },
    history_record_ids: [tipStateId],
    geometry_pool_hashes: [],
  };
}
