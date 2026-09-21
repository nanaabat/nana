"use client";

import type { OooSessionPayload } from "@/lib/ooo/session";
import { CadHostSetupTabs } from "@/components/cad/CadHostSetupTabs";
import { ECHO_SETUP_VERSION } from "@/lib/rhino/echo-setup-version";

/** Dood install hub. Title + version + Download. */
export function OooSetupContent({ session }: { session: OooSessionPayload | null }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-[var(--esi-text)] m-0">Dood</h1>
        <p className="text-sm text-[var(--esi-text-muted)] m-0">v{ECHO_SETUP_VERSION}</p>
        <p className="text-xs text-[var(--esi-text-muted)] m-0 mt-1">powered by ooo</p>
      </div>
      <CadHostSetupTabs product="ooo" session={session} />
    </div>
  );
}
