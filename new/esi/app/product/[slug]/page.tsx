import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { ProductPageView } from "@/components/product/ProductPageView";
import { ProductThemeForce } from "@/components/product/ProductThemeForce";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import { getProductPage, PRODUCT_SLUGS } from "@/lib/product/product-pages";

type Props = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return PRODUCT_SLUGS.filter((slug) => slug !== "enterprise").map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = getProductPage(slug);
  if (!product) return { title: "Product · Esi" };
  return {
    title: `${product.name} · Esi`,
    description: product.subhead,
  };
}

export default async function ProductSlugPage({ params }: Props) {
  const { slug } = await params;
  if (slug === "enterprise") notFound();
  const product = getProductPage(slug);
  if (!product) notFound();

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