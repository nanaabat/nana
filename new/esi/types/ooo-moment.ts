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
  /** CAD host. Stored on ooo_moments so the vault backup survives a reload. */
  host_tool?: string | null;
  /** Sheet filename or unsaved sheet id. Stored on ooo_moments. */
  sheet_key?: string | null;
  /** Same sheet name, used when mirroring into a chronicle event payload. */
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
  membership_role?: string | null;
};
