"use client";

import Link from "next/link";
import type { ProjectWithMeta } from "@/types/project";

type VaultQuickGridProps = {
  projects: ProjectWithMeta[];
  canCreate: boolean;
};

export function VaultQuickGrid({ projects, canCreate }: VaultQuickGridProps) {
  const sorted = [...projects].sort((a, b) => {
    const aT = a.last_state_at ? new Date(a.last_state_at).getTime() : 0;
    const bT = b.last_state_at ? new Date(b.last_state_at).getTime() : 0;
    return bT - aT;
  });

  return (
    <div className="esi-workspace-vaults">
      {sorted.map((project) => {
        const dots = Math.min(project.state_count, 8);
        return (
          <Link key={project.id} href={`/projects/${project.id}?tab=chronicle`} className="esi-workspace-vault-card">
            <h4 className="esi-workspace-vault-card__title">{project.title}</h4>
            <p className="esi-workspace-vault-card__meta">
              {project.state_count > 0
                ? `${project.state_count} trace ${project.state_count === 1 ? "file" : "files"} on Chronicle`
                : "Awaiting first trace from OOO"}
              {project.visibility !== "private" ? ` · ${project.visibility}` : ""}
            </p>
            {dots > 0 ? (
              <div className="esi-workspace-vault-card__rail" aria-hidden>
                {Array.from({ length: dots }, (_, i) => (
                  <span
                    key={i}
                    className={`esi-workspace-vault-card__dot${i === dots - 1 ? " is-current" : ""}`}
                  />
                ))}
              </div>
            ) : null}
          </Link>
        );
      })}
      {canCreate ? (
        <Link href="/projects/new" className="esi-workspace-vault-card esi-workspace-vault-card--new">
          + Link vault
        </Link>
      ) : null}
    </div>
  );
}
