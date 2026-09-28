/** OOO chronicle mirror on Esi one row per Rhino/Core record (moment). */

export type OooMoment = {
  id: string;
  vault_id: string;
  record_id: string;
  timeline_id: string;
  label: string | null;
  actor: string | null;
  command: string | null;
  branch_label: string | null;
  recorded_at: string;
  /** Not a table column. Carried into the chronicle event payload on write. */
  host_tool?: string | null;
  sheet_key?: string | null;
  filename?: string | null;
};

export type OooTimelineLane = {
  vault_id: string;
  timeline_id: string;
  label: string;
};

export type OooVaultLink = {
  vault_id: string;
  esi_project_id: string;
  owner_id: string;
  esi_project_url: string;
  fork_parent_vault_id?: string | null;
  /** Human title from the linked Esi project (filename stem when synced from Rhino). */
  title?: string | null;
};
