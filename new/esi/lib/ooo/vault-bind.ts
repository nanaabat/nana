/**
 * Vault bind payload for tip Download / Fork Open Exact.
 * Written beside the .3dm as .ooo/<filename>.json so OooConnect rejoins the right vault.
 */

import { appOriginForSite, isDoudDeployment, oooCoreUrlForSite } from "@/lib/config/doud-domain-env";
import { resolveMarketingAppOrigin } from "@/lib/config/public-hosts";
import { OOO_MAIN_CORE_URL, OOO_TEST_CORE_URL } from "@/lib/config/ooo-hosts";
import { env } from "@/config/env";

export type VaultBindPayload = {
  vault_id: string;
  ooo_endpoint: string;
  protocol: string;
  engine_profile_id: string;
  esi_project_url: string | null;
  esi_project_id: string | null;
  /** True when bind is for a fork child (sidecar must win over parent tip stamp). */
  fork_rebind: boolean;
  tip_record_id: string | null;
  host_tool: string | null;
  /** Filename identity for this sheet (.3dm / .ai). */
  sheet_key?: string | null;
  /** owner / maintainer / contributor / reviewer / viewer for the downloader. */
  membership_role?: string | null;
  /** main or @handle. Contributors reconnect onto this line. */
  working_branch?: string | null;
  /** Core timeline id for working_branch (tl_main or tl_collab_…). */
  timeline_id?: string | null;
  actor_handle?: string | null;
};

/** Mint a Core-style vault id for web forks that did not come from Rhino. */
export function mintOooVaultId(): string {
  const hex = crypto.randomUUID().replace(/-/g, "");
  return `proj_${hex}`;
}

export function isCoreStyleVaultId(id: string | null | undefined): boolean {
  return Boolean(id && /^proj_[0-9a-f]+$/i.test(id.trim()));
}

/** Prefer main Core for production; test Core for esi-test hosts. Doud uses ooo.wedoudin.com. */
export function defaultOooEndpointForApp(): string {
  const app = (env.NEXT_PUBLIC_APP_URL || "").toLowerCase();
  const tier = app.includes("esi-test") || app.includes("m7k9n2") || app.includes("ooo-test") ? "test" : "main";
  if (isDoudDeployment()) return oooCoreUrlForSite(tier);
  if (tier === "test") return OOO_TEST_CORE_URL;
  return OOO_MAIN_CORE_URL;
}

export function buildVaultBindPayload(input: {
  vaultId: string;
  esiProjectId: string;
  oooEndpoint?: string | null;
  forkRebind?: boolean;
  tipRecordId?: string | null;
  hostTool?: string | null;
  appOrigin?: string | null;
  sheetKey?: string | null;
  membershipRole?: string | null;
  workingBranch?: string | null;
  timelineId?: string | null;
  actorHandle?: string | null;
}): VaultBindPayload {
  const requested = input.appOrigin || env.NEXT_PUBLIC_APP_URL || "";
  const origin = isDoudDeployment() ? appOriginForSite(requested) : resolveMarketingAppOrigin(requested);
  return {
    vault_id: input.vaultId.trim(),
    ooo_endpoint: (input.oooEndpoint || defaultOooEndpointForApp()).replace(/\/+$/, ""),
    protocol: "1.0.0-mvp",
    engine_profile_id: "OOO-ECHO-r1",
    esi_project_url: `${origin}/projects/${input.esiProjectId}`,
    esi_project_id: input.esiProjectId,
    fork_rebind: Boolean(input.forkRebind),
    tip_record_id: input.tipRecordId?.trim() || null,
    host_tool: input.hostTool?.trim() || null,
    sheet_key: input.sheetKey?.trim() || null,
    membership_role: input.membershipRole?.trim() || null,
    working_branch: input.workingBranch?.trim() || null,
    timeline_id: input.timelineId?.trim() || null,
    actor_handle: input.actorHandle?.trim() || null,
  };
}

/** Sidecar JSON Rhino VaultAnchor.TryLoad accepts (snake_case + host_path). */
export function vaultBindToSidecarJson(
  bind: VaultBindPayload,
  hostPath: string,
): Record<string, unknown> {
  return {
    vault_id: bind.vault_id,
    ooo_endpoint: bind.ooo_endpoint,
    protocol: bind.protocol,
    engine_profile_id: bind.engine_profile_id,
    esi_project_url: bind.esi_project_url,
    esi_project_id: bind.esi_project_id,
    host_path: hostPath,
    fork_rebind: bind.fork_rebind || undefined,
    tip_record_id: bind.tip_record_id || undefined,
    host_tool: bind.host_tool || undefined,
    sheet_key: bind.sheet_key || undefined,
    membership_role: bind.membership_role || undefined,
    working_branch: bind.working_branch || undefined,
    timeline_id: bind.timeline_id || undefined,
    actor_handle: bind.actor_handle || undefined,
  };
}
