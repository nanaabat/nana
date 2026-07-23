"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { formatRelativeTime, formatBytes } from "@/lib/utils/format";
import { GOS_VAULT_COPY } from "@/lib/copy/gos-vault";
import { VaultMembershipIcon } from "@/components/projects/VaultMembershipIcon";
import type { ProjectWithMeta } from "@/types/project";

interface ProjectCardProps {
  project: ProjectWithMeta;
}

export function ProjectCard({ project }: ProjectCardProps) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const role = String(project.membership_role || "owner").trim() || "owner";
  const isOwner = role === "owner";
  const isShared = !isOwner;
  const ownerSlug = String(project.owner_slug || "").trim();

  useEffect(() => {
    setMounted(true);
  }, []);

  const lastActivity = project.last_state_at
    ? mounted
      ? formatRelativeTime(project.last_state_at)
      : "Recently"
    : "No activity yet";
  const stateLabel =
    project.state_count === 0
      ? GOS_VAULT_COPY.cardReadyMeta
      : project.state_count === 1
        ? "1 state"
        : `${project.state_count} states`;

  const handleDelete = useCallback(
    async (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (
        !confirm(
          `Delete vault “${project.title}”? This cannot be undone. You can create a new vault afterward.`
        )
      ) {
        return;
      }
      setDeleting(true);
      try {
        const res = await fetch(`/api/projects/${project.id}`, { method: "DELETE" });
        if (res.ok) {
          router.refresh();
          return;
        }
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        window.alert(data.error ?? "Could not delete vault.");
      } finally {
        setDeleting(false);
      }
    },
    [project.id, project.title, router]
  );

  return (
    <div className="esi-project-card relative">
      <Link href={`/projects/${project.id}`} className="block">
        <Card className="esi-project-card__inner hover:border-[var(--esi-accent)]/50 transition">
          <div className="flex items-start gap-2">
            <VaultMembershipIcon shared={isShared} className="mt-0.5" />
            <div className="min-w-0 flex-1">
              <h3
                className={`esi-project-card__title truncate font-medium text-[var(--esi-text)] ${
                  isOwner ? "pr-10" : ""
                }`}
              >
                {project.title}
              </h3>
              <p className="esi-project-card__meta mt-1 text-sm text-[var(--esi-text-muted)]">
                Updated {lastActivity} · {stateLabel}
                {isShared && role ? ` · ${role}` : ""}
                {isShared && ownerSlug ? ` · @${ownerSlug}` : ""}
              </p>
              {project.storage_bytes > 0 && (
                <p className="esi-project-card__storage mt-1 text-xs text-[var(--esi-text-muted)]">
                  {formatBytes(project.storage_bytes)}
                </p>
              )}
            </div>
          </div>
        </Card>
      </Link>
      {isOwner ? (
        <button
          type="button"
          className="absolute right-3 top-3 rounded-md border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-2 py-1 text-[11px] font-medium text-[var(--esi-text-muted)] hover:border-[var(--esi-error)]/50 hover:text-[var(--esi-error)] disabled:opacity-50"
          onClick={handleDelete}
          disabled={deleting}
          title="Delete vault"
        >
          {deleting ? "…" : "Delete"}
        </button>
      ) : null}
    </div>
  );
}
