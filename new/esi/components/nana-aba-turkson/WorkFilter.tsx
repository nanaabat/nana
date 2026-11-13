"use client";

import { useState } from "react";
import { ProjectCard } from "@/components/nana-aba-turkson/ProjectCard";
import { ARCHIVE_FILTERS, type ArchiveCategory, type ArchiveProject } from "@/content/nana-aba-turkson";

export function WorkFilter({ projects }: { projects: ArchiveProject[] }) {
  const [active, setActive] = useState<"all" | ArchiveCategory>("all");
  const visible =
    active === "all" ? projects : projects.filter((project) => project.categories.includes(active));

  return (
    <div>
      <div className="nat-filters" role="toolbar" aria-label="Filter projects">
        {ARCHIVE_FILTERS.map((filter) => (
          <button
            key={filter.id}
            type="button"
            aria-pressed={active === filter.id}
            onClick={() => setActive(filter.id)}
          >
            {filter.label}
          </button>
        ))}
      </div>
      {visible.length === 0 ? (
        <p className="nat-lede">No records in this category.</p>
      ) : (
        <ol className="nat-cards">
          {visible.map((project) => (
            <li key={project.slug}>
              <ProjectCard project={project} />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
