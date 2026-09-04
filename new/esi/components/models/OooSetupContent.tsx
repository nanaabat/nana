"use client";

import type { OooSessionPayload } from "@/lib/ooo/session";
import { CadHostSetupTabs } from "@/components/cad/CadHostSetupTabs";

/** Dood install hub. Two words max per label. */
export function OooSetupContent({ session }: { session: OooSessionPayload | null }) {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold text-[var(--esi-text)]">Dood</h1>
      <CadHostSetupTabs product="ooo" session={session} />
    </div>
  );
}
