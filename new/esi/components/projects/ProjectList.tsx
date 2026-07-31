import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { GOS_VAULT_COPY } from "@/lib/copy/gos-vault";
import { ProjectCard } from "./ProjectCard";
import { VaultMembershipIcon } from "./VaultMembershipIcon";
import { partitionVaultMembership } from "@/lib/projects/vault-membership";
import type { ProjectWithMeta } from "@/types/project";

interface ProjectListProps {
  projects: ProjectWithMeta[];
  canCreateProject: boolean;
  /** If set, primary CTA navigates here (full create flow). */
  createProjectHref?: string;
  onCreateProject?: () => void;
  /** Decoded pin ids: null = never customized. */
  pinIds?: string[] | null;
  onPinsChange?: (next: string[]) => void;
}

const createBtnClass =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--esi-accent)] px-4 py-2 text-sm font-medium text-[var(--esi-on-accent)] transition hover:opacity-90 disabled:pointer-events-none disabled:opacity-50";

function VaultGrid({
  projects,
  ownedProjects,
  pinIds,
  onPinsChange,
}: {
  projects: ProjectWithMeta[];
  ownedProjects: ProjectWithMeta[];
  pinIds?: string[] | null;
  onPinsChange?: (next: string[]) => void;
}) {
  return (
    <div className="esi-project-list__grid mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {projects.map((p) => (
        <ProjectCard
          key={p.id}
          project={p}
          pinIds={pinIds}
          ownedProjects={ownedProjects}
          onPinsChange={onPinsChange}
        />
      ))}
    </div>
  );
}

function VaultSectionHeading({ shared }: { shared: boolean }) {
  return (
    <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--esi-text)]">
      <VaultMembershipIcon shared={shared} size={15} />
      <span className="sr-only">{shared ? "Shared vaults" : "Your vaults"}</span>
    </h3>
  );
}

export function ProjectList({
  projects,
  canCreateProject,
  createProjectHref = "/projects/new",
  onCreateProject,
  pinIds = null,
  onPinsChange,
}: ProjectListProps) {
  const { owned, shared } = partitionVaultMembership(projects);
  // Legacy clients without membership_role: treat all as owned.
  const ownedList = projects.some((p) => p.membership_role) ? owned : projects;
  const sharedList = projects.some((p) => p.membership_role) ? shared : [];

  return (
    <section className="esi-project-list" aria-labelledby="esi-project-list-heading">
      <div className="esi-project-list__header flex flex-wrap items-center justify-between gap-4">
        <h2
          id="esi-project-list-heading"
          className="esi-project-list__title text-lg font-semibold text-[var(--esi-text)]"
        >
          Your vaults
        </h2>
        {canCreateProject && createProjectHref ? (
          <Link href={createProjectHref} className={createBtnClass}>
            Create vault
          </Link>
        ) : (
          <Button variant="primary" onClick={onCreateProject} disabled={!canCreateProject}>
            Create vault
          </Button>
        )}
      </div>
      {!canCreateProject && (
        <p className="esi-project-list__limit mt-2 text-sm text-[var(--esi-text-muted)]">
          You&apos;ve reached your vault limit. Upgrade to add more.
        </p>
      )}

      {projects.length === 0 ? (
        <div className="esi-project-list__empty mt-6 rounded-xl border border-dashed border-[var(--esi-border)] bg-[var(--esi-surface)] p-8 text-center">
          <p className="text-[var(--esi-text-muted)]">{GOS_VAULT_COPY.listEmpty}</p>
          {canCreateProject && createProjectHref ? (
            <Link href={createProjectHref} className={`${createBtnClass} mt-4`}>
              Create vault
            </Link>
          ) : (
            <Button variant="primary" className="mt-4" onClick={onCreateProject}>
              Create vault
            </Button>
          )}
        </div>
      ) : (
        <>
          <div className="mt-6">
            <VaultSectionHeading shared={false} />
            {ownedList.length === 0 ? (
              <p className="mt-2 text-sm text-[var(--esi-text-muted)]">No vaults here yet.</p>
            ) : (
              <VaultGrid
                projects={ownedList}
                ownedProjects={ownedList}
                pinIds={pinIds}
                onPinsChange={onPinsChange}
              />
            )}
          </div>
          {sharedList.length > 0 ? (
            <div className="mt-8">
              <VaultSectionHeading shared />
              <VaultGrid
                projects={sharedList}
                ownedProjects={ownedList}
                pinIds={pinIds}
                onPinsChange={onPinsChange}
              />
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
