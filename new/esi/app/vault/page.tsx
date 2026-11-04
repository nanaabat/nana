import type { Metadata } from "next";
import Link from "next/link";
import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import { publicVaultDetailsHref } from "@/lib/projects/public-vault-href";
import { listTrendingPublicVaults, type VaultverseVaultHit } from "@/lib/vaultverse/search";
import "../yc/doud/yc-doud.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "Douds · Esi",
  description: "Public vaults. No sign-in.",
  path: "/vault",
});

export default async function PublicVaultIndexPage() {
  let vaults: VaultverseVaultHit[] = [];
  try {
    vaults = await listTrendingPublicVaults(24);
  } catch {
    vaults = [];
  }

  return (
    <LandingMeProvider>
      <div className="esi-landing esi-landing--aba min-h-screen">
        <div className="relative z-10">
          <LandingSiteHeader hideAuthCtas />
          <main className="esi-yc-doud">
            <h1 className="esi-landing__memory">Douds</h1>
            <p className="esi-yc-doud__note">Public vaults. No sign-in.</p>
            <nav className="esi-yc-doud__lines" aria-label="Public vaults">
              {vaults.length > 0 ? (
                vaults.map((vault) => (
                  <Link
                    key={vault.id}
                    href={publicVaultDetailsHref({
                      handle: vault.owner_handle,
                      vaultId: vault.id,
                      slug: vault.slug,
                      visibility: "public",
                    })}
                    className="esi-yc-doud__line"
                  >
                    {vault.title}
                  </Link>
                ))
              ) : (
                <p className="esi-yc-doud__note">Public vaults will show here.</p>
              )}
            </nav>
          </main>
        </div>
      </div>
    </LandingMeProvider>
  );
}
