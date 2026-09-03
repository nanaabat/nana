"use client";

import { CadHostSetupTabs } from "@/components/cad/CadHostSetupTabs";

/** Mist model page: Dood install. Mist appears in Dood when entitled. */
export function MistSetupContent() {
  return (
    <div className="flex flex-col gap-6">
      <CadHostSetupTabs product="mist" session={null} />
    </div>
  );
}
