import type { Metadata } from "next";
import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { ProductPageView } from "@/components/product/ProductPageView";
import { ProductThemeForce } from "@/components/product/ProductThemeForce";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import { getProductPage } from "@/lib/product/product-pages";

export const metadata: Metadata = {
  title: "Enterprise · Esi",
  description:
    "One design timeline for the whole organization — org Chronicle, SSO, security review, and dedicated support.",
};

export default function EnterprisePage() {
  const product = getProductPage("enterprise");
  if (!product) return null;

  return (
    <div className="esi-product-shell">
      <ProductThemeForce />
      <LandingMeProvider>
        <LandingSiteHeader />
      </LandingMeProvider>
      <ProductPageView product={product} />
      <EsiSiteFooter className="esi-product-shell__footer" variant="landing" />
    </div>
  );
}
