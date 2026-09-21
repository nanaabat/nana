/**
 * OOO Chronicle identity — one vault, any machine, history = time machine.
 *
 * Connect binds a local folder (.ooo/config.json) to a cloud vault (projects.id).
 * OOO History rows are ooo_events; the spindle scrubs the same timeline on web + Rhino.
 */

export type OooVaultConfig = {
  schema_version?: number;
  vocabulary?: string;
  vault: {
    /** Must equal ESI projects.id — the only cross-device anchor. */
    id: string | null;
    title?: string | null;
    slug?: string | null;
  };
  web_origin?: string | null;
  working_branch?: string | null;
};

/** What Rhino / desktop must write under `.ooo/config.json` after Connect. */
export function oooConfigForProject(input: {
  projectId: string;
  title: string;
  slug?: string;
  webOrigin: string;
  workingBranch?: string;
}): OooVaultConfig {
  return {
    schema_version: 1,
    vocabulary: "ooo-v1",
    vault: {
      id: input.projectId,
      title: input.title,
      slug: input.slug ?? null,
    },
    web_origin: input.webOrigin.replace(/\/+$/, ""),
    working_branch: input.workingBranch ?? "main",
  };
}

export function isValidVaultBinding(config: OooVaultConfig | null, projectId: string): boolean {
  return Boolean(config?.vault?.id && config.vault.id === projectId);
}

/** Ingest payload — one Echo History row from any CAD host connector. */
export type OooHistoryIngestRow = {
  /** Required for idempotent sync (host record id or hash). */
  client_event_id: string;
  event_kind?: "intent" | "action" | "artifact" | "review" | "decision" | "merge" | "replay_marker" | "agent_task";
  event_name: string;
  /** Display label in History table, e.g. "ExtrudeCrv (2 objects): extrusion, object" */
  change_unit_label?: string;
  intent?: string;
  lane_key?: "model" | "drawings" | "presentation" | "other";
  branch_name?: string;
  parent_client_event_id?: string;
  /**
   * CAD host ToolRef — required for ORWD training (`rhino` | `revit` | `illustrator` | …).
   * Do not default to rhino in connectors; set the host that produced the event.
   */
  source_tool?: string;
  source_tool_version?: string;
  adapter_version?: string;
  actor_type?: "human" | "system" | "agent";
  happened_at?: string;
  payload?: Record<string, unknown>;
  /** When Land creates a checkpoint, link optional state id. */
  state_id?: string;
};

export const OOO_CONNECT_COPY = {
  lede: "Connect binds this folder to one vault id. OOO History on any PC with the same id continues the same timeline.",
  resume: "Open the project on another machine — use the same vault.id in .ooo/config.json and sync history.",
  offline: "Actions queue locally when offline; flush on reconnect using the same client_event_id.",
  genesis: "Project genesis",
  /** Primary path — no separate folder pairing step. */
  bind: "Connect (dc) in Rhino writes .ooo/config.json in your project folder. That is the bind — History syncs to this vault automatically.",
  viewport: "Each Rhino action uploads a viewport PNG — scrub the time machine to see how the model looked.",
  /** Only when the work never had OOO History (e.g. importing old files on web). */
  legacyUpload:
    "No OOO History yet? Upload a file below to seed the vault. Otherwise Connect (dc) in Rhino — it handles folder binding.",
} as const;
