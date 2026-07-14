"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ForkVaultModal } from "@/components/projects/ForkVaultModal";
import type { ProjectWithMeta } from "@/types/project";

type ChronicleVaultListProps = {
  /** When provided, skips client fetch (studio page already has projects). */
  projects?: ProjectWithMeta[];
  maxItems?: number;
};

function traceLabel(project: ProjectWithMeta): string {
  if (project.state_count > 0) {
    const noun = project.state_count === 1 ? "trace file" : "trace files";
    return `${project.state_count} ${noun} on OOO`;
  }
  return "Awaiting first trace from OOO";
}

/**
 * OOO History: each vault is a folder on disk. Trace files inside feed OOO
 * and land here. Primary action opens the Time Machine for that vault, secondary forks it.
 */
export function ChronicleVaultList({ projects: projectsProp, maxItems = 24 }: ChronicleVaultListProps) {
  const [vaults, setVaults] = useState<ProjectWithMeta[]>(projectsProp ?? []);
  const [forkProject, setForkProject] = useState<ProjectWithMeta | null>(null);

  useEffect(() => {
    if (projectsProp) {
      setVaults(projectsProp.slice(0, maxItems));
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/projects", { credentials: "include", cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as ProjectWithMeta[];
        if (!cancelled && Array.isArray(json)) setVaults(json.slice(0, maxItems));
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectsProp, maxItems]);

  if (vaults.length === 0) {
    return (
      <div className="esi-ooo-history esi-ooo-history--empty">
        <p className="esi-ooo-history__intro">
          A vault is a folder on disk. Trace files inside connect to OOO and land here as your history.
        </p>
        <p className="esi-ooo-history__empty-hint">No vaults yet.</p>
        <Link href="/projects/new" className="esi-ooo-history__action esi-ooo-history__action--primary">
          New vault
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="esi-ooo-history">
        <p className="esi-ooo-history__intro">
          A vault is a folder on disk. Trace files inside connect to OOO and land here. Open the Time
          Machine to scrub a vault, or fork it to branch its history.
        </p>
        <ul className="esi-ooo-history__list">
          {vaults.map((v) => (
            <li key={v.id} className="esi-ooo-history__row">
              <div className="esi-ooo-history__info">
                <Link href={`/projects/${v.id}`} className="esi-ooo-history__title">
                  {v.title || "Untitled vault"}
                </Link>
                <p className="esi-ooo-history__meta">
                  {traceLabel(v)}
                  {v.visibility !== "private" ? ` · ${v.visibility}` : ""}
                </p>
              </div>
              <div className="esi-ooo-history__actions">
                <Link
                  href={`/studio?vault=${encodeURIComponent(v.id)}`}
                  className="esi-ooo-history__action esi-ooo-history__action--primary"
                >
                  Open Time Machine
                </Link>
                <button
                  type="button"
                  className="esi-ooo-history__action esi-ooo-history__action--ghost"
                  onClick={() => setForkProject(v)}
                >
                  Fork
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <ForkVaultModal
        open={Boolean(forkProject)}
        onClose={() => setForkProject(null)}
        parentProjectId={forkProject?.id ?? ""}
        parentTitle={forkProject?.title}
      />
    </>
  );
}
