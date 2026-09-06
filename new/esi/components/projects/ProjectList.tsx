"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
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

function matchesUniverseQuery(p: ProjectWithMeta, q: string): boolean {
  if (!q) return true;
  const hay = [
    p.title,
    p.slug,
    p.owner_slug,
    p.description,
    p.membership_role,
  ]
    .map((x) => String(x || "").toLowerCase())
    .join(" ");
  return hay.includes(q);
}

export function ProjectList({
  projects,
  canCreateProject,
  createProjectHref = "/projects/new",
  onCreateProject,
  pinIds = null,
  onPinsChange,
}: ProjectListProps) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase().replace(/^@/, "");

  const filtered = useMemo(
    () => projects.filter((p) => matchesUniverseQuery(p, q)),
    [projects, q],
  );
  const { owned, shared } = partitionVaultMembership(filtered);
  const hasRoles = projects.some((p) => p.membership_role);
  const ownedList = hasRoles ? owned : filtered;
  const sharedList = hasRoles ? shared : [];
  const ownedAll = hasRoles
    ? partitionVaultMembership(projects).owned
    : projects;

  return (
    <section className="esi-project-list" aria-labelledby="esi-project-list-heading">
      <div className="esi-project-list__header flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2
            id="esi-project-list-heading"
            className="esi-project-list__title text-lg font-semibold text-[var(--esi-text)]"
          >
            Vault Universe
          </h2>
          <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
            Viewcards show the last Seal face. Search by vault or @username.
          </p>
        </div>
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

      <label className="esi-project-list__search mt-4 block max-w-md">
        <span className="sr-only">Search vaults and usernames</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search vault or @username"
          className="w-full rounded-lg border border-[var(--esi-border-subtle)] bg-[var(--esi-surface)] px-3 py-2 text-sm text-[var(--esi-text)] placeholder:text-[var(--esi-text-muted)]"
        />
      </label>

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
      ) : filtered.length === 0 ? (
        <p className="mt-6 text-sm text-[var(--esi-text-muted)]">
          No vaults match “{query.trim()}”.
        </p>
      ) : (
        <>
          <div className="mt-6">
            <VaultSectionHeading shared={false} />
            {ownedList.length === 0 ? (
              <p className="mt-2 text-sm text-[var(--esi-text-muted)]">No vaults here yet.</p>
            ) : (
              <VaultGrid
                projects={ownedList}
                ownedProjects={ownedAll}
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
                ownedProjects={ownedAll}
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
