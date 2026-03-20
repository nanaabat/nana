import Link from "next/link";
import { useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { formatRelativeTime, formatBytes } from "@/lib/utils/format";
import type { ProjectWithMeta } from "@/types/project";

interface ProjectCardProps {
  project: ProjectWithMeta;
}

export function ProjectCard({ project }: ProjectCardProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const lastActivity = project.last_state_at
    ? mounted
      ? formatRelativeTime(project.last_state_at)
      : "Recently"
    : "No activity yet";
  const stateLabel =
    project.state_count === 1 ? "1 state" : `${project.state_count} states`;

  return (
    <Link href={`/projects/${project.id}`} className="esi-project-card block">
      <Card className="esi-project-card__inner hover:border-[var(--esi-accent)]/50 transition">
        <h3 className="esi-project-card__title truncate font-medium text-[var(--esi-text)]">
          {project.title}
        </h3>
        <p className="esi-project-card__meta mt-1 text-sm text-[var(--esi-text-muted)]">
          Updated {lastActivity} · {stateLabel}
        </p>
        {project.storage_bytes > 0 && (
          <p className="esi-project-card__storage mt-1 text-xs text-[var(--esi-text-muted)]">
            {formatBytes(project.storage_bytes)}
          </p>
        )}
      </Card>
    </Link>
  );
}
