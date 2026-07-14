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

/**
 * Vault folders linked to OOO — trace files inside each vault feed Chronicle / OOO History.
 */
export function ChronicleVaultList({ projects: projectsProp, maxItems = 12 }: ChronicleVaultListProps) {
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

  if (vaults.length === 0) return null;

  return (
    <>
      <div className="esi-chronicle-vaults">
        <p className="esi-chronicle-vaults__label">Your vaults — fork keeps OOO History</p>
        <p className="esi-chronicle-vaults__hint">
          A vault is a folder on disk. Trace files inside connect to OOO and land on this Chronicle.
        </p>
        <ul className="esi-chronicle-vaults__list">
          {vaults.map((v) => (
            <li key={v.id} className="esi-chronicle-vaults__row">
              <Link href={`/projects/${v.id}`} className="esi-chronicle-vaults__title">
                {v.title || "Untitled vault"}
              </Link>
              <div className="esi-chronicle-vaults__actions">
                <Link
                  href={`/studio?vault=${encodeURIComponent(v.id)}`}
                  className="esi-chronicle-vaults__link"
                >
                  OOO History
                </Link>
                <button
                  type="button"
                  className="esi-chronicle-vaults__link"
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
