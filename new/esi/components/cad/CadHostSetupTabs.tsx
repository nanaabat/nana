"use client";

import { ProductSetupDownloadCard } from "@/components/cad/ProductSetupDownloadCard";
import type { CadSetupProduct } from "@/lib/ooo/product-cad-setup";
import type { OooSessionPayload } from "@/lib/ooo/session";

export type { CadSetupProduct };

type Props = {
  session: OooSessionPayload | null;
  product: CadSetupProduct;
};

/** Single Download. Staff get voice on that same button. */
export function CadHostSetupTabs({ session, product }: Props) {
  return <ProductSetupDownloadCard product={product} hosts="all" session={session} />;
}
