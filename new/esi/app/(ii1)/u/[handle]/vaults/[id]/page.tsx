import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { titleForServingHost } from "@/lib/seo/doud-document-title";
import { PublicVaultPage } from "@/components/projects/PublicVaultPage";
import { getCurrentUser } from "@/lib/auth/session";
import { parseChronicleShareStateId } from "@/lib/chronicle/chronicle-share-landing";
import { getPublicVaultPageModel } from "@/lib/db/public-vault-page";
import { getProjectRole } from "@/lib/db/project-access";
import { publicVaultDetailsHref } from "@/lib/projects/public-vault-href";
import { canReadProject } from "@/lib/projects/vault-membership";
import "@/app/workspace.css";
import "@/app/vault-hub.css";
import "@/app/signup-chronicle.css";

type PageProps = {
  params: Promise<{ handle: string; id: string }>;
  searchParams?:
    | Promise<{ tab?: string; state?: string }>
    | { tab?: string; state?: string };
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { handle, id } = await params;
  const host = (await headers()).get("host");
  const vault = await getPublicVaultPageModel(id, handle);
  if (!vault) return { title: titleForServingHost(host, "Vault · Esi") };
  return {
    title: titleForServingHost(host, `${vault.title} · @${vault.owner_handle} · Esi`),
    description: vault.description || `Vault Chronicle for @${vault.owner_handle}/${vault.slug}`,
  };
}

/**
 * Legacy public vault path by id. Canonical URL is /u/{handle}/{slug}.
 */
export default async function PublicUserVaultByIdPage({ params, searchParams }: PageProps) {
  const { handle, id } = await params;
  const sp = (await Promise.resolve(searchParams ?? {})) as { tab?: string; state?: string };
  const vault = await getPublicVaultPageModel(id, handle);
  if (!vault) notFound();

  const canonical = publicVaultDetailsHref({
    handle: vault.owner_handle,
    vaultId: vault.id,
    slug: vault.slug,
    visibility: vault.visibility,
  });
  const state = parseChronicleShareStateId(sp.state);
  if (canonical !== `/u/${encodeURIComponent(handle)}/vaults/${encodeURIComponent(id)}`) {
    const q = new URLSearchParams();
    if (sp.tab?.trim()) q.set("tab", sp.tab.trim());
    if (state) q.set("state", state);
    const qs = q.toString();
    redirect(qs ? `${canonical}?${qs}` : canonical);
  }

  const user = await getCurrentUser();
  let canOpenDesk = false;
  let isOwner = false;
  if (user) {
    const role = await getProjectRole(vault.id, user.id);
    canOpenDesk = canReadProject(role);
    isOwner = role === "owner" || user.id === vault.owner_id;
  }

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
          focusStateId={state}
        />
      </div>
    </main>
  );
}
