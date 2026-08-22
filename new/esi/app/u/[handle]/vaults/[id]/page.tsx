import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicVaultPage } from "@/components/projects/PublicVaultPage";
import { getCurrentUser } from "@/lib/auth/session";
import { getPublicVaultPageModel } from "@/lib/db/public-vault-page";
import { getProjectRole } from "@/lib/db/project-access";
import { canReadProject } from "@/lib/projects/vault-membership";
import "@/app/workspace.css";
import "@/app/vault-hub.css";
import "@/app/signup-chronicle.css";

type PageProps = {
  params: Promise<{ handle: string; id: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { handle, id } = await params;
  const vault = await getPublicVaultPageModel(id, handle);
  if (!vault) return { title: "Vault · Esi" };
  return {
    title: `${vault.title} · @${vault.owner_handle} · Esi`,
    description: vault.description || `Public vault Chronicle for @${vault.owner_handle}`,
  };
}

/**
 * Public vault details on the username path.
 * Same Chronicle machine as desk; no People / Settings.
 */
export default async function PublicUserVaultPage({ params }: PageProps) {
  const { handle, id } = await params;
  const vault = await getPublicVaultPageModel(id, handle);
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
          description={vault.description}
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
