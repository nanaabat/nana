"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ProjectList } from "@/components/projects/ProjectList";
import { planLimits } from "@/lib/constants/plans";
import { loadProjectsFromStorage } from "@/lib/client/projects-store";
import { DatabaseSetupNotice } from "@/components/projects/DatabaseSetupNotice";
import { isDatabaseSetupErrorMessage } from "@/lib/utils/db-setup";
import type { PlanSlug } from "@/types/user";
import type { ProjectWithMeta } from "@/types/project";

const MOCK_PLAN: PlanSlug = "free";

export default function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectWithMeta[]>([]);
  const [showDbSetup, setShowDbSetup] = useState(false);

  const refetchProjects = useCallback(async () => {
    try {
      const res = await fetch("/api/projects", { cache: "no-store", credentials: "include" });
      if (res.ok) {
        setShowDbSetup(false);
        const list = (await res.json()) as ProjectWithMeta[];
        setProjects(list);
        return;
      }
      const errBody = (await res.json().catch(() => ({}))) as { error?: string };
      if (errBody.error && isDatabaseSetupErrorMessage(errBody.error)) {
        setShowDbSetup(true);
        setProjects([]);
      }
    } catch {
      setProjects((prev) => (prev.length > 0 ? prev : loadProjectsFromStorage()));
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/projects", { cache: "no-store", credentials: "include" });
        if (cancelled) return;
        if (res.ok) {
          setShowDbSetup(false);
          const list = (await res.json()) as ProjectWithMeta[];
          setProjects(list);
          return;
        }
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        if (errBody.error && isDatabaseSetupErrorMessage(errBody.error)) {
          setShowDbSetup(true);
          setProjects([]);
          return;
        }
        setShowDbSetup(false);
      } catch {
        if (cancelled) return;
      }
      setProjects(loadProjectsFromStorage());
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onFocus = () => refetchProjects();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refetchProjects]);

  const limits = planLimits[MOCK_PLAN];
  const canCreateProject = projects.length < limits.projects;

  return (
    <div className="esi-projects-page">
      {showDbSetup && (
        <div className="mb-6">
          <DatabaseSetupNotice />
        </div>
      )}
      <div className="mb-6 flex justify-end">
        <Link
          href="/projects/new"
          className="text-sm font-medium text-[var(--esi-accent)] hover:underline"
        >
          + New project
        </Link>
      </div>
      <ProjectList
        projects={projects}
        canCreateProject={canCreateProject}
        createProjectHref="/projects/new"
      />
    </div>
  );
}
