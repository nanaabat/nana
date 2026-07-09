import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductPageView } from "@/components/product/ProductPageView";
import { ProductShell } from "@/components/product/ProductShell";
import { getProductPage, PRODUCT_SLUGS } from "@/lib/product/product-pages";

type Props = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return PRODUCT_SLUGS.map((slug) => ({ slug }));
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
  const product = getProductPage(slug);
  if (!product) notFound();

  return (
    <ProductShell activeSlug={product.slug}>
      <ProductPageView product={product} />
    </ProductShell>
  );
}
