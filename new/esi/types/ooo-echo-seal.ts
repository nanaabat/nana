/** Echo Seal product object (first-class, not only [seal] moment labels).
 *  Immutable remembered state of a Sheet; see lib/vault/core-model.ts SEAL_IMMUTABILITY. */

export type EchoSealKind = "manual" | "crash" | "nudge" | "session" | "review";

export type EchoSealPromise =
  | "named_tip"
  | "last_synced_tip"
  | "viewport_unknown";

export type EchoSealPinStatus =
  | "requested"
  | "core_pinned"
  | "esi_only"
  | "failed";

export type EchoSeal = {
  id: string;
  vault_id: string;
  tip_record_id: string;
  timeline_id: string;
  sheet_id: string | null;
  sheet_path: string | null;
  name: string;
  kind: EchoSealKind;
  promise: EchoSealPromise;
  span_from_record_id: string | null;
  span_to_record_id: string;
  pin_requested: boolean;
  pin_status: EchoSealPinStatus;
  core_marker_id: string | null;
  note: string | null;
  actor: string | null;
  owner_id: string | null;
  dismissed_at: string | null;
  promoted_from_kind: string | null;
  sealed_at: string;
  updated_at: string;
  /** Derived for UI */
  auto?: boolean;
  /** Legacy alias for tip */
  record_id?: string;
};

export type EchoSealActions = {
  seal_url: string;
  project_url: string;
  chronicle_hint: string;
  compare_hint: string;
  knife_hint: string;
  fork_hint: string;
  land_hint: string;
  mist_boundary: string;
};
