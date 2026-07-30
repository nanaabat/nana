"use client";

import Link from "next/link";
import { CadHostSetupTabs } from "@/components/cad/CadHostSetupTabs";

/**
 * Inum model setup: same CAD shape as other models, honest unavailable until
 * Inum setup routes ship. Never falls back to Echo Setup.
 */
export function InumSetupContent() {
  return (
    <div className="flex flex-col gap-6">
      <CadHostSetupTabs product="inum" session={null} />
      <p className="max-w-xl text-sm text-[var(--esi-text-muted)]">
        Need other models meanwhile?{" "}
        <Link href="/models/ooo" className="text-[var(--esi-accent)] underline">
          OOO Setup
        </Link>{" "}
        installs every entitled model your account already supports.
      </p>
    </div>
  );
}
