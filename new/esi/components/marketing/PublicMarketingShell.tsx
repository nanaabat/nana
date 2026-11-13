import { headers } from "next/headers";
import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { EsiSiteNav } from "@/components/esi/EsiHome";
import { ProductThemeForce } from "@/components/product/ProductThemeForce";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import { isDoudMarketingHost, isEsiMarketingHost } from "@/lib/config/public-hosts";

type Props = {
  children: React.ReactNode;
};

export async function PublicMarketingShell({ children }: Props) {
  const host = ((await headers()).get("host") ?? "").split(":")[0];
  const esi = isEsiMarketingHost(host);
  return (
    <div className="esi-landing esi-landing--aba esi-public-marketing min-h-screen">
      <ProductThemeForce />
      <LandingMeProvider>
        {esi ? <EsiSiteNav /> : <LandingSiteHeader doudSocialMenu={isDoudMarketingHost(host)} />}
        <main className="esi-public-marketing__main">{children}</main>
        <EsiSiteFooter className="esi-landing__site-footer" variant="landing" />
      </LandingMeProvider>
    </div>
  );
}
