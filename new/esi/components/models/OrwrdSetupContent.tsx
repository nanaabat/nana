"use client";

import Link from "next/link";
import { OrwdConnectWizard } from "@/components/rhino/OrwdConnectWizard";
import { Card } from "@/components/ui/Card";

/** ORWD model setup — Echo prerequisite + ORWDSetup download (Rhino). */
export function OrwrdSetupContent() {
  return (
    <div className="flex flex-col gap-6">
      <Card className="flex max-w-xl flex-col gap-3 border-[var(--esi-border)] p-6">
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--esi-text-muted)]">
          Step 1 · Echo
        </p>
        <h3 className="text-base font-semibold">Echo on this PC first</h3>
        <p className="text-sm text-[var(--esi-text-muted)]">
          ORWD reads Echo chronicle memory. Install Echo, connect a vault with{" "}
          <code className="text-xs">OooConnect</code>, then return here for ORWD Setup.
        </p>
        <Link href="/echo?echo=setup" className="text-sm font-medium text-[var(--esi-accent)] underline">
          Open Echo setup →
        </Link>
      </Card>

      <OrwdConnectWizard />
    </div>
  );
}
