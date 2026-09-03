"use client";

import { ProductSetupDownloadCard } from "@/components/cad/ProductSetupDownloadCard";
import type { OooSessionPayload } from "@/lib/ooo/session";

type Props = {
  session: OooSessionPayload | null;
};

/** Legacy export: Echo page now installs Dood. */
export function EchoUnifiedSetupWizard(_props: Props) {
  return <ProductSetupDownloadCard product="echo" hosts="all" emphasized />;
}
