"use client";

import { CadHostSetupTabs } from "@/components/cad/CadHostSetupTabs";

/** Inum model page: Dood install. Inum appears in Dood when entitled. */
export function InumSetupContent() {
  return (
    <div className="flex flex-col gap-6">
      <CadHostSetupTabs product="inum" session={null} />
    </div>
  );
}
