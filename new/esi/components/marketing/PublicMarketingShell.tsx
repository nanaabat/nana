import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { ProductThemeForce } from "@/components/product/ProductThemeForce";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";

type Props = {
  children: React.ReactNode;
};

export function PublicMarketingShell({ children }: Props) {
  return (
    <div className="esi-landing esi-landing--aba esi-public-marketing min-h-screen">
      <ProductThemeForce />
      <LandingMeProvider>
        <LandingSiteHeader />
        <main className="esi-public-marketing__main">{children}</main>
        <EsiSiteFooter className="esi-landing__site-footer" variant="landing" />
      </LandingMeProvider>
    </div>
  );
}
