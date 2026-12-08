import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { titleForServingHost } from "@/lib/seo/doud-document-title";
import { PublicVaultPage } from "@/components/projects/PublicVaultPage";
import { getCurrentUser } from "@/lib/auth/session";
import { parseChronicleShareStateId, vaultChronicleOgImagePath } from "@/lib/chronicle/chronicle-share-landing";
import { getPublicVaultPageByHandleSlug } from "@/lib/db/public-vault-page";
import { getProjectRole } from "@/lib/db/project-access";
import { canReadProject } from "@/lib/projects/vault-membership";
import { resolveVaultViewcardUrl } from "@/lib/chronicle/vault-viewcard";
import { getSiteMetadataBase } from "@/lib/seo/site-metadata";
import "@/app/workspace.css";
import "@/app/vault-hub.css";
import "@/app/signup-chronicle.css";

type PageProps = {
  params: Promise<{ handle: string; slug: string }>;
  searchParams?:
    | Promise<{ tab?: string; state?: string }>
    | { tab?: string; state?: string };
};

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const { handle, slug } = await params;
  const host = (await headers()).get("host");
  const sp = (await Promise.resolve(searchParams ?? {})) as { state?: string };
  const vault = await getPublicVaultPageByHandleSlug(handle, slug);
  if (!vault) return { title: titleForServingHost(host, "Vault · Esi") };
  const title = titleForServingHost(host, `${vault.title} · @${vault.owner_handle} · Esi`);
  const description = vault.description || `Vault Chronicle for @${vault.owner_handle}/${vault.slug}`;
  const path = `/u/${encodeURIComponent(vault.owner_handle)}/${encodeURIComponent(vault.slug)}`;
  const ogPath = vaultChronicleOgImagePath({
    handle: vault.owner_handle,
    slug: vault.slug,
    stateId: parseChronicleShareStateId(sp.state),
  });
  const ogImage = new URL(ogPath, getSiteMetadataBase()).toString();
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "article",
      siteName: "II.I",
      title,
      description,
      url: path,
      images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

/**
 * GitHub-style public vault page: /u/{handle}/{slug}
 * Same Chronicle machine as desk; no People / Settings.
 */
export default async function PublicUserVaultBySlugPage({ params, searchParams }: PageProps) {
  const { handle, slug } = await params;
  const sp = (await Promise.resolve(searchParams ?? {})) as { state?: string };
  const vault = await getPublicVaultPageByHandleSlug(handle, slug);
  if (!vault) notFound();

  const user = await getCurrentUser();
  let canOpenDesk = false;
  let isOwner = false;
  if (user) {
    const role = await getProjectRole(vault.id, user.id);
    canOpenDesk = canReadProject(role);
    isOwner = role === "owner" || user.id === vault.owner_id;
  }

  const coverPreviewUrl = await resolveVaultViewcardUrl(vault.id, vault.fork_parent_id);

  return (
    <main className="esi-public-vault-page">
      <div className="esi-public-vault-page__wrap">
        <PublicVaultPage
          vaultId={vault.id}
          title={vault.title}
          slug={vault.slug}
          description={vault.description}
          visibility={vault.visibility}
          ownerHandle={vault.owner_handle}
          ownerSlug={vault.owner_slug}
          forkParentId={vault.fork_parent_id}
          forkCredit={vault.fork_credit}
          canOpenDesk={canOpenDesk}
          isOwner={isOwner}
          focusStateId={parseChronicleShareStateId(sp.state)}
          coverPreviewUrl={coverPreviewUrl}
          coverMediaKind={vault.cover_media_kind}
        />
      </div>
    </main>
  );
}

