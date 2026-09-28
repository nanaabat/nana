"use client";

import { ProductSetupDownloadCard } from "@/components/cad/ProductSetupDownloadCard";
import type { CadSetupProduct } from "@/lib/ooo/product-cad-setup";
import type { OooSessionPayload } from "@/lib/ooo/session";

export type { CadSetupProduct };

type Props = {
  session: OooSessionPayload | null;
  product: CadSetupProduct;
  /** Paid Campus: one quiet Download. Version text stays off the button. */
  quietOnly?: boolean;
};

/** Quiet Download. Staff also get a second Doud voice Download. */
export function CadHostSetupTabs({ session, product, quietOnly = false }: Props) {
  return (
    <ProductSetupDownloadCard
      product={product}
      hosts="all"
      session={session}
      quietOnly={quietOnly}
    />
  );
}
