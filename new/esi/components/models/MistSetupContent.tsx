"use client";

import Link from "next/link";
import { MistConnectWizard } from "@/components/models/MistConnectWizard";
import { CadHostSetupTabs } from "@/components/cad/CadHostSetupTabs";

/** Mist model setup - one-click Mist alone; CAD universal + per-CAD tabs. */
export function MistSetupContent() {
  return (
    <div className="flex flex-col gap-6">
      <MistConnectWizard />
      <p className="max-w-xl text-sm text-[var(--esi-text-muted)]">
        Want History and Land too?{" "}
        <Link href="/echo" className="text-[var(--esi-accent)] underline">
          Add Echo Setup
        </Link>
        . Prefer every entitled model at once?{" "}
        <Link href="/models/ooo" className="text-[var(--esi-accent)] underline">
          OOO Setup
        </Link>
        .
      </p>
      <CadHostSetupTabs product="mist" session={null} />
    </div>
  );
}
