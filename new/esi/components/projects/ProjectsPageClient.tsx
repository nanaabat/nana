"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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

/** Strip client cache-bust so we never persist ?v= into local project state. */
export function stripCoverCacheBust(url: string | null | undefined): string {
  const raw = String(url || "").trim();
  if (!raw) return "";
  return raw.replace(/([?&])v=\d+/g, "$1").replace(/[?&]$/, "").replace(/\?&/, "?");
}

/**
 * Prefer sticky manual faces from local state when a quiet refresh races ahead of DB.
 * Server wins when it has a cover; otherwise keep the local manual cover.
 */
export function mergeProjectCovers(
  incoming: ProjectWithMeta[],
  previous: ProjectWithMeta[],
): ProjectWithMeta[] {
  const prevById = new Map(previous.map((p) => [p.id, p]));
  return incoming.map((row) => {
    const prev = prevById.get(row.id);
    if (!prev) return row;
    const serverCover = stripCoverCacheBust(row.cover_preview_url);
    const localCover = stripCoverCacheBust(prev.cover_preview_url);
    const localManual = String(prev.cover_record_id || "") === "manual" && Boolean(localCover);
    if (serverCover) {
      return {
        ...row,
        cover_preview_url: serverCover,
        cover_media_kind: row.cover_media_kind ?? prev.cover_media_kind ?? null,
        cover_mime: row.cover_mime ?? prev.cover_mime ?? null,
        cover_record_id: row.cover_record_id ?? prev.cover_record_id ?? null,
      };
    }
    if (localManual) {
      return {
        ...row,
        cover_preview_url: localCover,
        cover_record_id: "manual",
        cover_media_kind: prev.cover_media_kind ?? row.cover_media_kind ?? null,
        cover_mime: prev.cover_mime ?? row.cover_mime ?? null,
      };
    }
    return row;
  });
}

type Props = {
  initialProjects: ProjectWithMeta[];
  initialPlan: PlanSlug;
  initialProfile?: ProfileSeed | null;
};

/**
 * Content first: paint SSR / localStorage vaults immediately, refresh quietly.
 * Manual face uploads merge across quiet refresh so stills stick.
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
  const projectsRef = useRef(projects);
  const [showDbSetup, setShowDbSetup] = useState(false);
  const [plan, setPlan] = useState<PlanSlug>(initialPlan);
  const [pinIds, setPinIds] = useState<string[] | null>(() =>
    decodePinnedProjectIds(initialProfile?.pinIds ?? null),
  );
  const [profile, setProfile] = useState<ProfileSeed | null>(initialProfile);
  const [refreshing, setRefreshing] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(() => {
    projectsRef.current = projects;
  }, [projects]);

  const applyProjects = useCallback((list: ProjectWithMeta[]) => {
    projectsRef.current = list;
    setProjects(list);
    saveProjectsToStorage(list);
  }, []);

  const applyIncomingProjects = useCallback(
    (incoming: ProjectWithMeta[]) => {
      applyProjects(mergeProjectCovers(incoming, projectsRef.current));
    },
    [applyProjects],
  );

  const refetchProjects = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/projects", { cache: "no-store", credentials: "include" });
      if (res.status === 401) { setSessionExpired(true); return; }
      if (res.ok) {
        setSessionExpired(false);
        setShowDbSetup(false);
        applyIncomingProjects((await res.json()) as ProjectWithMeta[]);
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
  }, [applyIncomingProjects]);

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
        if ([projectsRes, meRes, profileRes].some(res => res.status === 401)) {
          setSessionExpired(true);
          return;
        }
        setSessionExpired(false);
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
          applyIncomingProjects((await projectsRes.json()) as ProjectWithMeta[]);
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
  }, [applyIncomingProjects]);

  useEffect(() => {
    const onFocus = () => void refetchProjects();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refetchProjects]);

  const canCreateProject = canAddProject(plan, projects);

  const onCoverChange = useCallback(
    (projectId: string, coverPreviewUrl: string, coverMediaKind?: "image" | "video" | null) => {
      const clean = stripCoverCacheBust(coverPreviewUrl);
      applyProjects(
        projectsRef.current.map((p) =>
          p.id === projectId
            ? {
                ...p,
                cover_preview_url: clean || coverPreviewUrl,
                cover_record_id: "manual",
                cover_media_kind: coverMediaKind ?? p.cover_media_kind ?? null,
              }
            : p,
        ),
      );
    },
    [applyProjects],
  );

  return (
    <div className="esi-projects-page esi-projects-page--docked">
      {sessionExpired && (
        <div role="alert">
          <p>Your session needs to be renewed to continue.</p>
          <button type="button" onClick={() => {
            const next = window.location.pathname + window.location.search;
            window.location.assign("/login?" + new URLSearchParams({ next }));
          }}>Continue to Vault</button>
        </div>
      )}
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
