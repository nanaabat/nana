/**
 * ForkPackage contract (ADR-016 / ooo/docs/fork-package.md).
 * Never hollow: tip artifact + history/geometry slice required for Open Exact.
 */

import { DESIGN_LICENSES } from "@/lib/constants/project-create";
import { defaultOooEndpointForApp } from "@/lib/ooo/vault-bind";

export const FORK_PACKAGE_SCHEMA_VERSION = 1 as const;

export type ForkPackageHostTool =
  | "rhino"
  | "revit"
  | "grasshopper"
  | "illustrator"
  | "indesign"
  | "autocad"
  | "solidworks"
  | "blender"
  | "sketchup"
  | "archicad"
  | "vectorworks"
  | "esi"
  | string;

export type ForkPackageCredit = {
  based_on: { project_id: string; title?: string; url?: string };
  continued_by: { user_id: string; display_name?: string };
  license_url?: string;
};

export type ForkPackageLicenseSnapshot = {
  key: string;
  title: string;
  body: string;
};

/** Host-native tip. Rhino Phase A: content-addressed .3dm or pool blob id. */
export type ForkPackageTipArtifact = {
  content_type: string;
  /** sha256 hex or `sha256:<hex>` */
  content_hash: string;
  /** Storage URL or local path hint; optional when blob lives in OOO pool */
  locator?: string;
  byte_length?: number;
};

export type ForkPackage = {
  schema_version: typeof FORK_PACKAGE_SCHEMA_VERSION;
  host_tool: ForkPackageHostTool;
  parent_vault_id: string;
  child_vault_id: string;
  tip_record_id: string;
  tip_artifact: ForkPackageTipArtifact;
  /** OOO record ids included for Land / Open Exact */
  history_record_ids: string[];
  /** Geometry pool content hashes referenced by the slice */
  geometry_pool_hashes: string[];
  vault_anchor: Record<string, unknown>;
  license_snapshot?: ForkPackageLicenseSnapshot | null;
  credit?: ForkPackageCredit | null;
  accepted_at?: string | null;
  /** True when Open Exact can land tip geometry in the matching CAD host. */
  open_exact_ready?: boolean;
};

export type ForkPackageReadiness =
  | { ok: true; tip_record_id: string; host_tool: ForkPackageHostTool }
  | { ok: false; reason: "no_tip" | "no_host_artifact" | "incomplete_pool" | "license_required" };

/** Host tip fields the CAD connector may POST before child_vault_id exists. */
export type ForkHostPackageInput = {
  host_tool: ForkPackageHostTool;
  tip_record_id: string;
  tip_artifact: ForkPackageTipArtifact;
  history_record_ids?: string[];
  geometry_pool_hashes?: string[];
  parent_vault_id?: string;
};

/** True when a package has the minimum fields for Open Exact. */
export function isForkPackageOpenExactReady(pkg: ForkPackage | null | undefined): boolean {
  if (!pkg) return false;
  if (pkg.schema_version !== FORK_PACKAGE_SCHEMA_VERSION) return false;
  if (!pkg.host_tool?.trim()) return false;
  if (!pkg.parent_vault_id?.trim() || !pkg.child_vault_id?.trim()) return false;
  if (!pkg.tip_record_id?.trim()) return false;
  if (!pkg.tip_artifact?.content_hash?.trim()) return false;
  if (!Array.isArray(pkg.history_record_ids) || pkg.history_record_ids.length === 0) return false;
  return true;
}

/** Foreign forks need Accept when parent license is set and not "none". */
export function licenseRequiresForkAccept(licenseKey: string | null | undefined): boolean {
  const key = (licenseKey ?? "").trim().toLowerCase();
  if (!key || key === "none") return false;
  return true;
}

export function licenseSnapshotFromKey(licenseKey: string | null | undefined): ForkPackageLicenseSnapshot | null {
  const key = (licenseKey ?? "").trim();
  if (!key || key.toLowerCase() === "none") return null;
  const preset = DESIGN_LICENSES.find((l) => l.value === key);
  return {
    key,
    title: preset?.label ?? key,
    body: preset
      ? `${preset.label}. See project license on the parent vault.`
      : `Custom license (${key}). See parent vault for terms.`,
  };
}

export function buildForkCredit(input: {
  parentProjectId: string;
  parentTitle?: string | null;
  parentSlug?: string | null;
  parentOwnerSlug?: string | null;
  forkerUserId: string;
  forkerDisplayName?: string | null;
  licenseKey?: string | null;
  appOrigin?: string | null;
}): ForkPackageCredit {
  const origin = (input.appOrigin ?? "").replace(/\/$/, "");
  const basedUrl =
    origin && input.parentSlug && input.parentOwnerSlug
      ? `${origin}/${input.parentOwnerSlug}/${input.parentSlug}`
      : origin
        ? `${origin}/projects/${input.parentProjectId}`
        : undefined;
  const licenseUrl = basedUrl ? `${basedUrl}` : undefined;
  return {
    based_on: {
      project_id: input.parentProjectId,
      title: input.parentTitle?.trim() || undefined,
      url: basedUrl,
    },
    continued_by: {
      user_id: input.forkerUserId,
      display_name: input.forkerDisplayName?.trim() || undefined,
    },
    license_url: licenseUrl,
  };
}

export function validateHostPackageInput(
  input: ForkHostPackageInput | null | undefined
): { ok: true; value: ForkHostPackageInput } | { ok: false; error: string } {
  if (!input) return { ok: false, error: "host_package required for Open Exact" };
  if (!input.host_tool?.trim()) return { ok: false, error: "host_package.host_tool required" };
  if (!input.tip_record_id?.trim()) return { ok: false, error: "host_package.tip_record_id required" };
  if (!input.tip_artifact?.content_hash?.trim()) {
    return { ok: false, error: "host_package.tip_artifact.content_hash required" };
  }
  return { ok: true, value: input };
}

export function assembleForkPackage(input: {
  host: ForkHostPackageInput;
  parentVaultId: string;
  childVaultId: string;
  license_snapshot?: ForkPackageLicenseSnapshot | null;
  credit?: ForkPackageCredit | null;
  accepted_at?: string | null;
}): ForkPackage {
  const history =
    input.host.history_record_ids && input.host.history_record_ids.length > 0
      ? input.host.history_record_ids
      : [input.host.tip_record_id];
  return {
    schema_version: FORK_PACKAGE_SCHEMA_VERSION,
    host_tool: input.host.host_tool,
    parent_vault_id: input.parentVaultId,
    child_vault_id: input.childVaultId,
    tip_record_id: input.host.tip_record_id,
    tip_artifact: input.host.tip_artifact,
    history_record_ids: history,
    geometry_pool_hashes: input.host.geometry_pool_hashes ?? [],
    vault_anchor: {
      vault_id: input.childVaultId,
      protocol: "1.0.0-mvp",
      engine_profile_id: "OOO-ECHO-r1",
      tip_record_id: input.host.tip_record_id,
      host_tool: input.host.host_tool,
      fork_rebind: true,
      // Desk / Rhino OooConnect use this when Download ships the companion sidecar.
      ooo_endpoint: defaultOooEndpointForApp(),
    },
    license_snapshot: input.license_snapshot ?? null,
    credit: input.credit ?? null,
    accepted_at: input.accepted_at ?? null,
    open_exact_ready: true,
  };
}
