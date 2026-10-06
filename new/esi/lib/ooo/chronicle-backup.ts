/**
 * Vault backup of a moment or Seal.
 * A later sync must fill a sheet or Seal onto an existing row.
 * It must not wipe a Seal that is already stored.
 */

import type { OooHistoryIngestRow } from "@/lib/ooo/chronicle-identity";

export type ChronicleBackupRow = {
  event_kind?: string | null;
  event_name?: string | null;
  change_unit_label?: string | null;
  payload?: Record<string, unknown> | null;
};

function clean(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Filename the vault should remember for this sheet. */
export function sheetKeyFromSeal(sheetId?: string | null, sheetPath?: string | null): string | null {
  const path = clean(sheetPath);
  if (path) {
    const base = path.split(/[/\\]/).filter(Boolean).pop();
    if (base) return base;
  }
  const id = clean(sheetId);
  return id || null;
}

export function sheetKeyFromPayload(payload?: Record<string, unknown> | null): string | null {
  if (!payload) return null;
  return sheetKeyFromSeal(
    typeof payload.sheet_key === "string" ? payload.sheet_key : null,
    typeof payload.filename === "string" ? payload.filename : null,
  );
}

/** True when this row is a named Seal tip, not an ordinary moment. */
export function isSealChronicleRow(row: ChronicleBackupRow): boolean {
  const name = clean(row.event_name).replace(/[\s_-]+/g, "");
  const label = clean(row.change_unit_label);
  const note = clean(row.payload?.seal_note);
  return Boolean(note) || row.event_kind === "seal" || /^oooseal$/i.test(name) || /^\[seal\]/i.test(label);
}

/**
 * Fields to write onto an existing chronicle row.
 * Null means the vault backup is already complete for this sync.
 */
export function chronicleBackupUpdates(
  existing: ChronicleBackupRow,
  incoming: OooHistoryIngestRow,
): Record<string, unknown> | null {
  const updates: Record<string, unknown> = {};
  const payload: Record<string, unknown> = { ...(existing.payload ?? {}) };
  let payloadChanged = false;
  const existingIsSeal = isSealChronicleRow(existing);

  const incomingSheet = sheetKeyFromPayload(incoming.payload ?? null);
  if (incomingSheet && !sheetKeyFromPayload(payload)) {
    payload.sheet_key = incomingSheet;
    payload.filename = incomingSheet;
    payloadChanged = true;
  }

  const incomingHost =
    clean(incoming.source_tool) ||
    clean(incoming.payload?.host_tool);
  if (incomingHost && !clean(payload.host_tool)) {
    payload.host_tool = incomingHost;
    payloadChanged = true;
  }

  const incomingNote = clean(incoming.payload?.seal_note);
  if (incomingNote && !clean(payload.seal_note)) {
    payload.seal_note = incomingNote;
    payloadChanged = true;
  }

  const incomingIsSeal = isSealChronicleRow({
    event_kind: incoming.event_kind,
    event_name: incoming.event_name,
    change_unit_label: incoming.change_unit_label,
    payload: incoming.payload ?? null,
  });

  if (incomingIsSeal && !existingIsSeal) {
    const label = clean(incoming.change_unit_label);
    if (label) updates.change_unit_label = label.slice(0, 500);
    const name = clean(incoming.event_name);
    if (name) updates.event_name = name;
  } else if (!clean(existing.change_unit_label)) {
    const label = clean(incoming.change_unit_label);
    if (label) updates.change_unit_label = label.slice(0, 500);
  }

  if (payloadChanged) updates.payload = payload;
  return Object.keys(updates).length > 0 ? updates : null;
}
