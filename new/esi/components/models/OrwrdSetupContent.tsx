"use client";

import { CadHostSetupTabs } from "@/components/cad/CadHostSetupTabs";

/** Orwrd model page: Dood install. ORWD appears in Dood when entitled. */
export function OrwrdSetupContent() {
  return (
    <div className="flex flex-col gap-6">
      <CadHostSetupTabs product="orwd" session={null} />
    </div>
  );
}
