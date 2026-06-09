"use client";

import { useCallback, useEffect, useState } from "react";
import {
  addMoment,
  loadProfileState,
  removeMoment,
  updatePrivateProfile,
  updatePublicProfile,
} from "@/lib/client/profile-store";
import type { EsiProfileState, PrivateProfile, ProfileMoment, PublicProfile } from "@/types/profile";
import type { ProjectWithMeta } from "@/types/project";

function projectMoments(projects: ProjectWithMeta[]): ProfileMoment[] {
  return projects
    .filter((p) => p.visibility === "public" || p.state_count > 0)
    .map((p) => ({
      id: `project-${p.id}`,
      kind: "project" as const,
      visibility: p.visibility === "public" ? ("public" as const) : ("private" as const),
      caption:
        p.state_count > 0
          ? `${p.state_count} ${p.state_count === 1 ? "moment" : "moments"} on the timeline`
          : "Vault initialized — first commit coming soon",
      createdAt: p.last_state_at ?? p.updated_at ?? p.created_at,
      projectId: p.id,
      projectTitle: p.title,
      stateCount: p.state_count,
    }));
}

export function useEsiProfile(projects: ProjectWithMeta[]) {
  const [profile, setProfile] = useState<EsiProfileState | null>(null);
  const [meHandle, setMeHandle] = useState("you");
  const [meName, setMeName] = useState("You");

  useEffect(() => {
    let cancelled = false;
    async function loadMe() {
      try {
        const res = await fetch("/api/me", { credentials: "include" });
        if (!res.ok) return;
        const json = (await res.json()) as { ownerHandle?: string; displayName?: string };
        if (cancelled) return;
        const handle = json.ownerHandle ?? "you";
        const name = json.displayName ?? "You";
        setMeHandle(handle);
        setMeName(name);
        setProfile(loadProfileState(handle, name));
      } catch {
        if (!cancelled) setProfile(loadProfileState());
      }
    }
    loadMe();
    return () => {
      cancelled = true;
    };
  }, []);

  const savePublic = useCallback((patch: Partial<PublicProfile>) => {
    setProfile((prev) => (prev ? updatePublicProfile(prev, patch) : prev));
  }, []);

  const savePrivate = useCallback((patch: Partial<PrivateProfile>) => {
    setProfile((prev) => (prev ? updatePrivateProfile(prev, patch) : prev));
  }, []);

  const postMoment = useCallback((moment: ProfileMoment) => {
    setProfile((prev) => (prev ? addMoment(prev, moment) : prev));
  }, []);

  const deleteMoment = useCallback((id: string) => {
    setProfile((prev) => (prev ? removeMoment(prev, id) : prev));
  }, []);

  const publicMoments = [
    ...(profile?.moments.filter((m) => m.visibility === "public") ?? []),
    ...projectMoments(projects).filter((m) => m.visibility === "public"),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const privateMoments = [
    ...(profile?.moments.filter((m) => m.visibility === "private") ?? []),
    ...projectMoments(projects).filter((m) => m.visibility !== "public"),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    profile,
    meHandle,
    meName,
    publicMoments,
    privateMoments,
    savePublic,
    savePrivate,
    postMoment,
    deleteMoment,
  };
}
