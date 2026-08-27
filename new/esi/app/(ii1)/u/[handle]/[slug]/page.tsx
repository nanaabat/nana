import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicVaultPage } from "@/components/projects/PublicVaultPage";
import { getCurrentUser } from "@/lib/auth/session";
import { getPublicVaultPageByHandleSlug } from "@/lib/db/public-vault-page";
import { getProjectRole } from "@/lib/db/project-access";
import { canReadProject } from "@/lib/projects/vault-membership";
import "@/app/workspace.css";
import "@/app/vault-hub.css";
import "@/app/signup-chronicle.css";

type PageProps = {
  params: Promise<{ handle: string; slug: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { handle, slug } = await params;
  const vault = await getPublicVaultPageByHandleSlug(handle, slug);
  if (!vault) return { title: "Vault · Esi" };
  return {
    title: `${vault.title} · @${vault.owner_handle} · Esi`,
    description: vault.description || `Vault Chronicle for @${vault.owner_handle}/${vault.slug}`,
  };
}

/**
 * GitHub-style public vault page: /u/{handle}/{slug}
 * Same Chronicle machine as desk; no People / Settings.
 */
export default async function PublicUserVaultBySlugPage({ params }: PageProps) {
  const { handle, slug } = await params;
  const vault = await getPublicVaultPageByHandleSlug(handle, slug);
  if (!vault) notFound();

  const user = await getCurrentUser();
  let canOpenDesk = false;
  if (user) {
    const role = await getProjectRole(vault.id, user.id);
    canOpenDesk = canReadProject(role);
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
        />
      </div>
    </main>
  );
}
