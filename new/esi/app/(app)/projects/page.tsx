"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ProjectList } from "@/components/projects/ProjectList";
import { canAddProject } from "@/lib/billing/plan-gates";
import { loadProjectsFromStorage } from "@/lib/client/projects-store";
import { DatabaseSetupNotice } from "@/components/projects/DatabaseSetupNotice";
import { decodePinnedProjectIds } from "@/lib/morpho/profile-pins-client";
import { isDatabaseSetupErrorMessage } from "@/lib/utils/db-setup";
import type { PlanSlug } from "@/types/user";
import type { ProjectWithMeta } from "@/types/project";

function normalizePlan(raw: unknown): PlanSlug {
  const t = String(raw || "free").trim().toLowerCase();
  if (t === "plus" || t === "pro" || t === "pro_plus" || t === "beta" || t === "staff") {
    return t;
  }
  return "free";
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectWithMeta[]>([]);
  const [showDbSetup, setShowDbSetup] = useState(false);
  const [plan, setPlan] = useState<PlanSlug>("free");
  const [pinIds, setPinIds] = useState<string[] | null>(null);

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
        const [projectsRes, meRes, profileRes] = await Promise.all([
          fetch("/api/projects", { cache: "no-store", credentials: "include" }),
          fetch("/api/me", { cache: "no-store", credentials: "include" }),
          fetch("/api/profile", { cache: "no-store", credentials: "include" }),
        ]);
        if (cancelled) return;
        if (meRes.ok) {
          const me = (await meRes.json().catch(() => ({}))) as { plan?: string };
          setPlan(normalizePlan(me.plan));
        }
        if (profileRes.ok) {
          const profile = (await profileRes.json().catch(() => ({}))) as {
            private?: { pinnedProjectIds?: string[] };
          };
          setPinIds(decodePinnedProjectIds(profile.private?.pinnedProjectIds ?? []));
        }
        if (projectsRes.ok) {
          setShowDbSetup(false);
          const list = (await projectsRes.json()) as ProjectWithMeta[];
          setProjects(list);
          return;
        }
        const errBody = (await projectsRes.json().catch(() => ({}))) as { error?: string };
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

  const canCreateProject = canAddProject(plan, projects);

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
          + New vault
        </Link>
      </div>
      <ProjectList
        projects={projects}
        canCreateProject={canCreateProject}
        createProjectHref="/projects/new"
        pinIds={pinIds}
        onPinsChange={setPinIds}
      />
    </div>
  );
}
