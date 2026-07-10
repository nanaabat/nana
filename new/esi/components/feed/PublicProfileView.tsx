"use client";

import { useMemo, useState } from "react";
import { PortfolioExperience } from "@/components/feed/PortfolioExperience";
import { IiiPublicComposer } from "@/components/feed/IiiPublicComposer";
import type { PublicProjectSummary } from "@/lib/portfolio/build-public-feed";
import type { PostMomentInput } from "@/hooks/useEsiProfile";
import type { PrivateProfile, ProfileMoment, PublicProfile, PublicPulseSummary } from "@/types/profile";

type PublicProfileViewProps = {
  profile: PublicProfile;
  privateProfile?: PrivateProfile;
  moments: ProfileMoment[];
  publicProjects: PublicProjectSummary[];
  isOwner?: boolean;
  pulsePublic?: boolean;
  pulse?: PublicPulseSummary | null;
  vaultLinkOverride?: string;
};

/** Free II.I public page — Morphline + Timorph (image / video / PDF booklet) + published time machines. */
export function PublicProfileView({
  profile,
  privateProfile,
  moments: initialMoments,
  publicProjects,
  isOwner = false,
  pulsePublic = false,
  pulse = null,
  vaultLinkOverride,
}: PublicProfileViewProps) {
  const [moments, setMoments] = useState(initialMoments);

  const projectOptions = useMemo(
    () => publicProjects.map((p) => ({ id: p.id, title: p.title })),
    [publicProjects],
  );

  async function postMoment(input: PostMomentInput) {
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
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { message?: string };
      throw new Error(json.message || "Could not Timorph");
    }
    const json = (await res.json()) as { moment: ProfileMoment };
    setMoments((prev) => [json.moment, ...prev]);
  }

  async function deleteMoment(id: string) {
    if (id.startsWith("public-project-") || id.startsWith("project-")) return;
    await fetch(`/api/moments/${id}`, { method: "DELETE", credentials: "include" });
    setMoments((prev) => prev.filter((m) => m.id !== id));
  }

  return (
    <PortfolioExperience
      profile={profile}
      privateProfile={privateProfile}
      moments={moments}
      publicProjects={publicProjects}
      isOwner={isOwner}
      pulsePublic={pulsePublic}
      pulse={pulse}
      vaultLinkOverride={vaultLinkOverride}
      variant="public"
      onDelete={isOwner ? deleteMoment : undefined}
      composer={
        isOwner ? (
          <IiiPublicComposer projects={projectOptions} onPost={postMoment} />
        ) : null
      }
    />
  );
}
