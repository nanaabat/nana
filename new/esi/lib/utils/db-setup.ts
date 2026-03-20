/** Server-side: raw DB/PostgREST error → projects migrations likely missing. */
export function isProjectsSchemaRelatedError(raw: string): boolean {
  return /table.*projects|schema cache|relation.*projects.*does not exist|could not find the table.*projects/i.test(
    raw
  ) || /column.*\b(slug|owner_slug|license|readme|template_key)\b.*does not exist/i.test(raw);
}

/** Server-side: raw DB/PostgREST/storage error → states/storage migrations likely missing. */
export function isProjectMemorySchemaRelatedError(raw: string): boolean {
  return (
    isProjectsSchemaRelatedError(raw) ||
    /table.*states|table.*state_files|relation.*states.*does not exist|relation.*state_files.*does not exist|could not find the table.*states|could not find the table.*state_files/i.test(
      raw
    ) ||
    /column.*\b(last_state_at|state_count|storage_bytes|lane_key|lineage_type|artifact_role)\b.*does not exist/i.test(
      raw
    ) ||
    /bucket.*state-files.*not found|storage.*bucket|new row violates row-level security policy for table "objects"/i.test(
      raw
    )
  );
}

/** Client-side: user-facing error body from GET/POST /api/projects. */
export function isDatabaseSetupErrorMessage(message: string): boolean {
  const m = message.toLowerCase();
  if (m.includes("database not set up") || m.includes("project memory is not set up"))
    return true;
  return isProjectMemorySchemaRelatedError(m);
}

export function projectsSchemaErrorUserMessage(afterRun: "try again" | "refresh" = "try again"): string {
  const tail = afterRun === "refresh" ? "then refresh." : "then try again.";
  return `Database not set up yet. In Supabase go to SQL Editor, run the script in supabase/migrations/20260304000000_create_projects.sql (see docs/esi-supabase-setup.md Step 6), ${tail}`;
}

export function projectMemorySchemaErrorUserMessage(
  afterRun: "try again" | "refresh" = "try again"
): string {
  const tail = afterRun === "refresh" ? "then refresh." : "then try again.";
  return `Project memory is not set up yet. In Supabase go to SQL Editor, run the scripts in supabase/migrations/20260304000000_create_projects.sql, 20260305100000_projects_slug_readme_license.sql, and 20260305130000_create_project_memory.sql (see docs/esi-supabase-setup.md Step 6). If you still have legacy desktop pairing/auth tables, run 20260320140000_drop_desktop_tables.sql, ${tail}`;
}
