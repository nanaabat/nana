"use client";

import Link from "next/link";
import { OrwdConnectWizard } from "@/components/rhino/OrwdConnectWizard";
import { Card } from "@/components/ui/Card";

/** ORWD model setup - Echo recommended for warm start, not required. */
export function OrwrdSetupContent() {
  return (
    <div className="flex flex-col gap-6">
      <Card className="flex max-w-xl flex-col gap-3 border-[var(--esi-border)] p-6">
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--esi-text-muted)]">
          Optional · Echo
        </p>
        <h3 className="text-base font-semibold">Echo improves ORWD (not required)</h3>
        <p className="text-sm text-[var(--esi-text-muted)]">
          ORWD works alone with cold-start suggest. Add Echo when you want chronicle memory and
          warmer patterns. Pick your OOO model in Studio or Rhino after Connect.
        </p>
        <Link href="/echo?echo=setup" className="text-sm font-medium text-[var(--esi-accent)] underline">
          Open Echo setup →
        </Link>
      </Card>

      <OrwdConnectWizard />
    </div>
  );
}
