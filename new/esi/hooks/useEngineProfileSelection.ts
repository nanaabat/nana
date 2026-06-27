"use client";

import { useEffect, useState } from "react";
import { useOooSessionOptional } from "@/components/ooo/OooSessionProvider";
import {
  readStoredEngineProfileId,
  writeStoredEngineProfileId,
} from "@/lib/ooo/client-storage";
import type { OooEngineProfile } from "@/lib/ooo/engine-profiles";

export function useEngineProfileSelection(
  projectId: string,
  onChange?: (profile: OooEngineProfile) => void
) {
  const ctx = useOooSessionOptional();
  const session = ctx?.session ?? null;
  const loading = ctx?.loading ?? true;
  const [profileId, setProfileId] = useState("");

  useEffect(() => {
    if (!session) return;
    const stored = readStoredEngineProfileId(projectId);
    const initial =
      (stored && session.engine_profiles.some((p) => p.id === stored) ? stored : null) ??
      session.default_engine_profile_id;
    setProfileId(initial);
  }, [session, projectId]);

  const activeProfile =
    session?.engine_profiles.find((p) => p.id === profileId) ?? session?.engine_profiles[0];

  useEffect(() => {
    if (activeProfile) onChange?.(activeProfile);
  }, [activeProfile, onChange]);

  function selectProfile(nextId: string) {
    setProfileId(nextId);
    writeStoredEngineProfileId(projectId, nextId);
    const profile = session?.engine_profiles.find((p) => p.id === nextId);
    if (profile) onChange?.(profile);
  }

  return {
    loading,
    ready: Boolean(session?.ready),
    session,
    profiles: session?.engine_profiles ?? [],
    profileId,
    activeProfile,
    selectProfile,
  };
}
