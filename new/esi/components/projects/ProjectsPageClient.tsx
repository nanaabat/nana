"use client";

import { useCallback, useEffect, useState } from "react";
import { ProjectList } from "@/components/projects/ProjectList";
import { canAddProject } from "@/lib/billing/plan-gates";
import {
  loadProjectsFromStorage,
  saveProjectsToStorage,
} from "@/lib/client/projects-store";
import { DatabaseSetupNotice } from "@/components/projects/DatabaseSetupNotice";
import { decodePinnedProjectIds } from "@/lib/morpho/profile-pins-client";
import { isDatabaseSetupErrorMessage } from "@/lib/utils/db-setup";
import type { PlanSlug } from "@/types/user";
import type { ProjectWithMeta } from "@/types/project";

type ProfileSeed = {
  handle?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  joinedLabel?: string | null;
  pinIds?: string[] | null;
};

function normalizePlan(raw: unknown): PlanSlug {
  const t = String(raw || "free").trim().toLowerCase();
  if (t === "plus" || t === "pro" || t === "pro_plus" || t === "beta" || t === "staff") {
    return t;
  }
  return "free";
}

type Props = {
  initialProjects: ProjectWithMeta[];
  initialPlan: PlanSlug;
  initialProfile?: ProfileSeed | null;
};

/**
 * Content first: paint SSR / localStorage vaults immediately, refresh quietly.
 */
export function ProjectsPageClient({
  initialProjects,
  initialPlan,
  initialProfile = null,
}: Props) {
  const [projects, setProjects] = useState<ProjectWithMeta[]>(() => {
    if (initialProjects.length > 0) return initialProjects;
    return loadProjectsFromStorage();
  });
  const [showDbSetup, setShowDbSetup] = useState(false);
  const [plan, setPlan] = useState<PlanSlug>(initialPlan);
  const [pinIds, setPinIds] = useState<string[] | null>(() =>
    decodePinnedProjectIds(initialProfile?.pinIds ?? null),
  );
  const [profile, setProfile] = useState<ProfileSeed | null>(initialProfile);
  const [refreshing, setRefreshing] = useState(false);

  const applyProjects = useCallback((list: ProjectWithMeta[]) => {
    setProjects(list);
    saveProjectsToStorage(list);
  }, []);

  const refetchProjects = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/projects", { cache: "no-store", credentials: "include" });
      if (res.ok) {
        setShowDbSetup(false);
        applyProjects((await res.json()) as ProjectWithMeta[]);
        return;
      }
      const errBody = (await res.json().catch(() => ({}))) as { error?: string };
      if (errBody.error && isDatabaseSetupErrorMessage(errBody.error)) {
        setShowDbSetup(true);
      }
    } catch {
      /* keep painted content */
    } finally {
      setRefreshing(false);
    }
  }, [applyProjects]);

  useEffect(() => {
    if (initialProjects.length > 0) {
      saveProjectsToStorage(initialProjects);
    }
  }, [initialProjects]);

  useEffect(() => {
    let cancelled = false;
    async function quietRefresh() {
      setRefreshing(true);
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
          const body = (await profileRes.json().catch(() => ({}))) as {
            public?: {
              handle?: string;
              displayName?: string;
              avatarUrl?: string;
              createdAt?: string;
            };
            private?: { pinnedProjectIds?: string[] };
          };
          setPinIds(decodePinnedProjectIds(body.private?.pinnedProjectIds ?? []));
          const created = body.public?.createdAt;
          let joined: string | null = null;
          if (created) {
            const days = Math.max(
              0,
              Math.floor((Date.now() - Date.parse(created)) / (24 * 60 * 60 * 1000)),
            );
            joined =
              days <= 0
                ? "Joined today"
                : days === 1
                  ? "Joined 1 day ago"
                  : `Joined ${days} days ago`;
          }
          setProfile({
            handle: body.public?.handle ?? null,
            displayName: body.public?.displayName ?? null,
            avatarUrl: body.public?.avatarUrl ?? null,
            joinedLabel: joined,
          });
        }
        if (projectsRes.ok) {
          setShowDbSetup(false);
          applyProjects((await projectsRes.json()) as ProjectWithMeta[]);
          return;
        }
        const errBody = (await projectsRes.json().catch(() => ({}))) as { error?: string };
        if (errBody.error && isDatabaseSetupErrorMessage(errBody.error)) {
          setShowDbSetup(true);
        }
      } catch {
        /* keep painted */
      } finally {
        if (!cancelled) setRefreshing(false);
      }
    }
    void quietRefresh();
    return () => {
      cancelled = true;
    };
  }, [applyProjects]);

  useEffect(() => {
    const onFocus = () => void refetchProjects();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refetchProjects]);

  const canCreateProject = canAddProject(plan, projects);

  const onCoverChange = useCallback(
    (projectId: string, coverPreviewUrl: string, coverMediaKind?: "image" | "video" | null) => {
      applyProjects(
        projects.map((p) =>
          p.id === projectId
            ? {
                ...p,
                cover_preview_url: coverPreviewUrl,
                cover_record_id: "manual",
                cover_media_kind: coverMediaKind ?? p.cover_media_kind ?? null,
              }
            : p,
        ),
      );
    },
    [applyProjects, projects],
  );

  return (
    <div className="esi-projects-page esi-projects-page--docked">
      {showDbSetup && (
        <div className="mb-6">
          <DatabaseSetupNotice />
        </div>
      )}
      <ProjectList
        projects={projects}
        canCreateProject={canCreateProject}
        createProjectHref="/projects/new"
        pinIds={pinIds}
        onPinsChange={setPinIds}
        onCoverChange={onCoverChange}
        profile={profile}
        plan={plan}
        refreshing={refreshing}
      />
    </div>
  );
}
