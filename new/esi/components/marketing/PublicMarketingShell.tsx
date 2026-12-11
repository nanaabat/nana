import { headers } from "next/headers";
import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { ProductThemeForce } from "@/components/product/ProductThemeForce";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import { isDoudMarketingHost } from "@/lib/config/public-hosts";
import { isEsixvvHost } from "@/lib/copy/physical-os";

type Props = {
  children: React.ReactNode;
};

export async function PublicMarketingShell({ children }: Props) {
  const host = ((await headers()).get("host") ?? "").split(":")[0];
  return (
    <div className="esi-landing esi-landing--aba esi-public-marketing min-h-screen">
      <ProductThemeForce />
      <LandingMeProvider>
        <LandingSiteHeader
          chrome={isDoudMarketingHost(host) ? "doud" : "esi"}
          voice={isEsixvvHost(host) ? "esi-os" : "doud"}
        />
        <main className="esi-public-marketing__main">{children}</main>
        <EsiSiteFooter className="esi-landing__site-footer" variant="landing" />
      </LandingMeProvider>
    </div>
  );
}
