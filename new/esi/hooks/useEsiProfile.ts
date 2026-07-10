"use client";

import { useCallback, useEffect, useState } from "react";
import {
  DEFAULT_PRIVATE_PROFILE,
  DEFAULT_PUBLIC_PROFILE,
  loadProfileState,
} from "@/lib/client/profile-store";
import { buildPublicPortfolioFeed, projectToPortfolioMoment } from "@/lib/portfolio/build-public-feed";
import { isPlaceholderProfileHandle } from "@/lib/utils/slug";
import type { EsiProfileState, PrivateProfile, ProfileMoment, PublicProfile } from "@/types/profile";
import type { ProjectWithMeta } from "@/types/project";
import type { NavUserPayload } from "@/lib/auth/nav-user";

export type PostMomentInput = {
  kind: ProfileMoment["kind"];
  visibility: ProfileMoment["visibility"];
  caption: string;
  projectId?: string;
  file?: File | null;
  previewUrl?: string | null;
  viewRatio?: ProfileMoment["viewRatio"];
};

function projectMoments(projects: ProjectWithMeta[], visibility: "public" | "private"): ProfileMoment[] {
  return projects
    .filter((p) => {
      if (visibility === "public") return p.visibility === "public";
      return p.visibility !== "public";
    })
    .filter((p) => p.state_count > 0 || visibility === "private")
    .map((p) =>
      projectToPortfolioMoment({
        id: p.id,
        title: p.title,
        slug: p.slug ?? p.title,
        state_count: p.state_count,
        last_state_at: p.last_state_at ?? p.updated_at ?? p.created_at,
      }),
    )
    .map((m) => {
      const stateCount = projects.find((p) => p.id === m.projectId)?.state_count ?? 0;
      return {
        ...m,
        visibility: visibility === "public" ? ("public" as const) : ("private" as const),
        caption:
          stateCount > 0
            ? m.caption
            : visibility === "private"
              ? "Vault initialized first commit coming soon"
              : m.caption,
      };
    });
}

function resolveHandle(publicHandle: string, ownerHandle: string): string {
  if (!isPlaceholderProfileHandle(publicHandle)) return publicHandle;
  return ownerHandle;
}

export function useEsiProfile(projects: ProjectWithMeta[]) {
  const [profile, setProfile] = useState<EsiProfileState | null>(null);
  const [apiMoments, setApiMoments] = useState<ProfileMoment[]>([]);
  const [publicUrl, setPublicUrl] = useState<string | null>(null);
  const [meHandle, setMeHandle] = useState("");
  const [meName, setMeName] = useState("");
  const [usingApi, setUsingApi] = useState(false);

  const reload = useCallback(async () => {
    let ownerHandle = "";
    let displayName = "";

    try {
      const [profileRes, momentsRes, meRes] = await Promise.all([
        fetch("/api/profile", { credentials: "include", cache: "no-store" }),
        fetch("/api/moments", { credentials: "include", cache: "no-store" }),
        fetch("/api/me", { credentials: "include", cache: "no-store" }),
      ]);

      if (meRes.ok) {
        const me = (await meRes.json()) as NavUserPayload;
        ownerHandle = me.ownerHandle?.trim() ?? "";
        displayName = me.displayName?.trim() ?? "";
        setMeHandle(ownerHandle);
        setMeName(displayName);
      }

      if (profileRes.ok) {
        const json = (await profileRes.json()) as {
          public: PublicProfile;
          private: PrivateProfile;
          publicUrl?: string;
        };
        const handle = resolveHandle(json.public.handle, ownerHandle);
        const name =
          json.public.displayName && json.public.displayName !== "You"
            ? json.public.displayName
            : displayName || json.public.displayName;

        setProfile({
          public: { ...json.public, handle, displayName: name },
          private: json.private,
          moments: [],
        });
        setPublicUrl(json.publicUrl ?? `/u/${handle}`);
        setUsingApi(true);
      } else {
        const local = loadProfileState(ownerHandle, displayName);
        setProfile(local);
        setPublicUrl(ownerHandle ? `/u/${local.public.handle}` : null);
      }

      if (momentsRes.ok) {
        const json = (await momentsRes.json()) as { moments: ProfileMoment[] };
        setApiMoments(json.moments);
      }
    } catch {
      setProfile(loadProfileState(ownerHandle, displayName));
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const savePublic = useCallback(
    async (patch: Partial<PublicProfile>) => {
      setProfile((prev) =>
        prev ? { ...prev, public: { ...prev.public, ...patch } } : prev
      );
      if (!usingApi) return;
      try {
        const res = await fetch("/api/profile", {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        if (res.ok) {
          const json = (await res.json()) as { public: PublicProfile; publicUrl?: string };
          const handle = resolveHandle(json.public.handle, meHandle);
          setProfile((prev) =>
            prev ? { ...prev, public: { ...json.public, handle } } : prev
          );
          setPublicUrl(json.publicUrl ?? (handle ? `/u/${handle}` : null));
        }
      } catch {
        // keep optimistic state
      }
    },
    [usingApi, meHandle]
  );

  const savePrivate = useCallback(
    async (patch: Partial<PrivateProfile>) => {
      setProfile((prev) =>
        prev ? { ...prev, private: { ...prev.private, ...patch } } : prev
      );
      if (!usingApi) return;
      try {
        await fetch("/api/profile", {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
      } catch {
        // keep optimistic state
      }
    },
    [usingApi]
  );

  const postMoment = useCallback(
    async (input: PostMomentInput) => {
      if (usingApi) {
        try {
          const form = new FormData();
          form.set("caption", input.caption);
          form.set("visibility", input.visibility);
          form.set("kind", input.kind);
          if (input.projectId) form.set("projectId", input.projectId);
          if (input.viewRatio) form.set("viewRatio", input.viewRatio);
          if (input.file) form.set("file", input.file);

          const res = await fetch("/api/moments", {
            method: "POST",
            credentials: "include",
            body: form,
          });

          if (res.ok) {
            const json = (await res.json()) as { moment: ProfileMoment };
            setApiMoments((prev) => [json.moment, ...prev]);
            return;
          }
        } catch {
          // fall through to local
        }
      }

      const localMoment: ProfileMoment = {
        id: `moment-${Date.now()}`,
        kind: input.file ? "media" : input.kind,
        visibility: input.visibility,
        caption: input.caption,
        createdAt: new Date().toISOString(),
        projectId: input.projectId,
        projectTitle: projects.find((p) => p.id === input.projectId)?.title,
        mediaUrl: input.previewUrl ?? undefined,
        mediaKind: input.file
          ? input.file.type === "application/pdf" || input.file.name.toLowerCase().endsWith(".pdf")
            ? "pdf"
            : input.file.type.startsWith("video/")
              ? "video"
              : "photo"
          : undefined,
        viewRatio: input.viewRatio,
      };
      setApiMoments((prev) => [localMoment, ...prev]);
    },
    [projects, usingApi]
  );

  const deleteMoment = useCallback(
    async (id: string) => {
      if (id.startsWith("project-") || id.startsWith("public-project-")) return;
      if (usingApi) {
        try {
          await fetch(`/api/moments/${id}`, { method: "DELETE", credentials: "include" });
        } catch {
          return;
        }
      }
      setApiMoments((prev) => prev.filter((m) => m.id !== id));
    },
    [usingApi]
  );

  const userMoments = apiMoments.length > 0 ? apiMoments : (profile?.moments ?? []);

  const publicMoments = buildPublicPortfolioFeed(
    userMoments,
    projects
      .filter((p) => p.visibility === "public")
      .map((p) => ({
        id: p.id,
        title: p.title,
        slug: p.slug ?? p.title,
        state_count: p.state_count,
        last_state_at: p.last_state_at ?? p.updated_at ?? p.created_at,
      })),
  );

  const privateMoments = [
    ...userMoments.filter((m) => m.visibility === "private"),
    ...projectMoments(projects, "private"),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const resolvedHandle = resolveHandle(profile?.public.handle ?? "", meHandle);
  const resolvedName = profile?.public.displayName || meName || "Account";

  return {
    profile: profile ?? {
      public: { ...DEFAULT_PUBLIC_PROFILE, handle: resolvedHandle, displayName: resolvedName },
      private: DEFAULT_PRIVATE_PROFILE,
      moments: [],
    },
    privateProfile: profile?.private ?? DEFAULT_PRIVATE_PROFILE,
    meHandle: resolvedHandle,
    meName: resolvedName,
    publicUrl: publicUrl ?? (resolvedHandle ? `/u/${resolvedHandle}` : null),
    publicMoments,
    privateMoments,
    apiMoments: userMoments,
    savePublic,
    savePrivate,
    postMoment,
    deleteMoment,
    reloadProfile: reload,
  };
}
