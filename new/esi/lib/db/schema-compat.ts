/**
 * Shared helpers for optional Supabase columns that may lag behind app deploys.
 * Keep Chronicle/studio reads from hard-failing when prod schema is behind.
 */

/** True when PostgREST/Postgres says a named column (or relation) is missing. */
export function missingSchemaColumn(message: string, column: string): boolean {
  const msg = String(message || "");
  if (!msg || !column) return false;
  return (
    new RegExp(column, "i").test(msg) &&
    /(column|schema cache|does not exist|relation|unexpected input)/i.test(msg)
  );
}

/** Columns Chronicle/state reads must tolerate when absent on older DBs. */
export const STATES_OPTIONAL_COLUMNS = ["ooo_version", "branch_name", "source_relative_path"] as const;
