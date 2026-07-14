"use client";

import Link from "next/link";
import { MistConnectWizard } from "@/components/models/MistConnectWizard";
import { Card } from "@/components/ui/Card";

/** Mist model setup - Echo plugin required; host model switch picks combos. */
export function MistSetupContent() {
  return (
    <div className="flex flex-col gap-6">
      <Card className="flex max-w-xl flex-col gap-3 border-[var(--esi-border)] p-6">
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--esi-text-muted)]">
          Step 1 · Echo plugin
        </p>
        <h3 className="text-base font-semibold">Install the Rhino plugin (Echo Setup)</h3>
        <p className="text-sm text-[var(--esi-text-muted)]">
          Mist is its own model, but the Rhino connector ships with Echo Setup. Run Echo Setup once
          for vault bind and the OOO History panel. Then Mist Setup enables canvas collab.
        </p>
        <Link href="/echo?echo=setup" className="text-sm font-medium text-[var(--esi-accent)] underline">
          Open Echo setup →
        </Link>
      </Card>

      <MistConnectWizard />
    </div>
  );
}
