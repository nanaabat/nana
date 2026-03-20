/**
 * Shown when the projects / project-memory migrations are missing.
 */
export function DatabaseSetupNotice() {
  return (
    <div
      className="rounded-xl border border-[var(--esi-warning)] bg-[var(--esi-surface-elevated)] px-5 py-4 shadow-sm"
      role="alert"
      aria-labelledby="db-setup-title"
    >
      <h3
        id="db-setup-title"
        className="text-base font-semibold tracking-tight text-[var(--esi-text)]"
      >
        Setup required
      </h3>
      <p className="mt-3 text-sm leading-relaxed text-[var(--esi-text)]">
        Database not set up yet. In Supabase go to SQL Editor, run the scripts in{" "}
        <code className="rounded bg-[var(--esi-bg)] px-1.5 py-0.5 font-mono text-[0.8rem] text-[var(--esi-text)]">
          supabase/migrations/20260304000000_create_projects.sql
        </code>{" "}
        ,{" "}
        <code className="rounded bg-[var(--esi-bg)] px-1.5 py-0.5 font-mono text-[0.8rem] text-[var(--esi-text)]">
          20260305100000_projects_slug_readme_license.sql
        </code>
        , and{" "}
        <code className="rounded bg-[var(--esi-bg)] px-1.5 py-0.5 font-mono text-[0.8rem] text-[var(--esi-text)]">
          20260305130000_create_project_memory.sql
        </code>{" "}
        (see{" "}
        <code className="rounded bg-[var(--esi-bg)] px-1.5 py-0.5 font-mono text-[0.8rem] text-[var(--esi-text)]">
          docs/esi-supabase-setup.md
        </code>{" "}
        Step 6), then try again.
      </p>
      <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-[var(--esi-text)] marker:font-medium">
        <li>Open Supabase → SQL Editor.</li>
        <li className="pl-1">
          Run{" "}
          <code className="rounded bg-[var(--esi-bg)] px-1.5 py-0.5 font-mono text-[0.8rem] text-[var(--esi-text)]">
            20260304000000_create_projects.sql
          </code>{" "}
          then{" "}
          <code className="rounded bg-[var(--esi-bg)] px-1.5 py-0.5 font-mono text-[0.8rem] text-[var(--esi-text)]">
            20260305100000_projects_slug_readme_license.sql
          </code>
          , then{" "}
          <code className="rounded bg-[var(--esi-bg)] px-1.5 py-0.5 font-mono text-[0.8rem] text-[var(--esi-text)]">
            20260305130000_create_project_memory.sql
          </code>
          .
        </li>
        <li>
          See{" "}
          <code className="rounded bg-[var(--esi-bg)] px-1.5 py-0.5 font-mono text-[0.8rem] text-[var(--esi-text)]">
            docs/esi-supabase-setup.md
          </code>{" "}
          Step 6.
        </li>
      </ol>
    </div>
  );
}
