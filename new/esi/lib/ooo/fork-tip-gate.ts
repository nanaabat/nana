import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { ForkHostPackageInput } from "@/lib/ooo/fork-package";
import { getProjectTipCadPointer } from "@/lib/ooo/tip-cad-pointer";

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

export type ForkTipReadiness = {
  has_ooo_link: boolean;
  tip_state_id: string | null;
  tip_filename: string | null;
  tip_ready: boolean;
  /** How fork may proceed without a CAD host_package body. */
  mode: "esi_tip_file" | "empty_ok" | "blocked";
  open_exact_hint: string;
};

/** Tip file eligible for Open Exact (must match gate + host_package synthesis). */
export function isCadTipFile(f: {
  original_filename?: string | null;
  mime_type?: string | null;
  sha256?: string | null;
}): boolean {
  if (!f.sha256?.trim()) return false;
  const name = (f.original_filename || "").toLowerCase();
  const mime = (f.mime_type || "").toLowerCase();
  return (
    name.endsWith(".3dm") ||
    name.endsWith(".rvt") ||
    name.endsWith(".ai") ||
    mime.includes("rhino") ||
    mime.includes("octet-stream")
  );
}

/** Preview tip readiness for Explore / Desk / fork gate UI (never hollow). */
export async function inspectForkTipReadiness(
  parentProjectId: string
): Promise<ForkTipReadiness> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    return {
      has_ooo_link: false,
      tip_state_id: null,
      tip_filename: null,
      tip_ready: true,
      mode: "empty_ok",
      open_exact_hint:
        "Dev mode: tip check skipped (no service role). Production always verifies tip CAD.",
    };
  }

  const { data: link } = await admin
    .from("ooo_vault_links")
    .select("vault_id")
    .eq("esi_project_id", parentProjectId)
    .maybeSingle();
  const hasOooLink = Boolean(link && (link as { vault_id?: string }).vault_id);

  const pointer = await getProjectTipCadPointer(parentProjectId);
  let tipStateId = pointer?.stateId ?? null;
  let tipFilename: string | null = pointer?.filename ?? null;
  let tipReady = Boolean(pointer?.sha256 || pointer?.stateId);

  // Fallback: newest state with a CAD primary (legacy hosts without tip pointer).
  if (!tipReady) {
    const { data: states } = await admin
      .from("states")
      .select("id")
      .eq("project_id", parentProjectId)
      .order("created_at", { ascending: false })
      .limit(1);

    tipStateId =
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
        const tipFile = (
          files as Array<{
            sha256: string;
            mime_type: string;
            original_filename: string;
            file_size_bytes: number;
          }>
        ).find(isCadTipFile);
        if (tipFile?.sha256) {
          tipReady = true;
          tipFilename = tipFile.original_filename || "tip.cad";
        }
      }
    }
  }

  if (tipReady) {
    return {
      has_ooo_link: hasOooLink,
      tip_state_id: tipStateId,
      tip_filename: tipFilename,
      tip_ready: true,
      mode: "esi_tip_file",
      open_exact_hint: tipFilename
        ? `Tip CAD ready (${tipFilename}). Fork copies History + tip so you can open it on web or Desktop.`
        : "Tip CAD ready. Fork copies History + tip so you can open it on web or Desktop.",
    };
  }

  if (hasOooLink) {
    return {
      has_ooo_link: true,
      tip_state_id: tipStateId,
      tip_filename: null,
      tip_ready: false,
      mode: "blocked",
      open_exact_hint:
        "Echo-linked vault: fork needs tip CAD for Open Exact (never hollow). "
        + "Fork from Echo in Rhino, or Seal/upload a tip .3dm on Esi first.",
    };
  }

  return {
    has_ooo_link: false,
    tip_state_id: tipStateId,
    tip_filename: null,
    tip_ready: true,
    mode: "empty_ok",
    open_exact_hint:
      "Chronicle fork OK. No tip CAD on file yet; open CAD after you Seal a tip on the child vault.",
  };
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

  const ready = await inspectForkTipReadiness(input.parentProjectId);
  if (ready.mode === "blocked") {
    return { ok: false, error: ready.open_exact_hint };
  }
  return { ok: true, mode: ready.mode };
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
  ).find(isCadTipFile);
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
