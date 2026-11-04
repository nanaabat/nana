import type { Metadata } from "next";
import { ProjectList } from "@/components/projects/ProjectList";
import { buildPageMetadata } from "@/lib/seo/site-metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Douds · Esi",
  description: "Public vaults. No sign-in.",
  path: "/vault",
});

/**
 * Guest vault home. Same Verse surface as vault.tryesi.com, without the
 * signed-in /projects gate (that route redirects to signup).
 */
export default function PublicVaultIndexPage() {
  return (
    <ProjectList
      projects={[]}
      canCreateProject={false}
      initialSurface="verse"
      vaultPhone
    />
  );
}
