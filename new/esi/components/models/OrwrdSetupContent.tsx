"use client";

import Link from "next/link";
import { OrwdConnectWizard } from "@/components/rhino/OrwdConnectWizard";
import { CadHostSetupTabs } from "@/components/cad/CadHostSetupTabs";

/** ORWD model setup - Orwrd alone; Echo optional; CAD tabs. */
export function OrwrdSetupContent() {
  return (
    <div className="flex flex-col gap-6">
      <OrwdConnectWizard />
      <p className="max-w-xl text-sm text-[var(--esi-text-muted)]">
        Echo improves warm suggest (optional).{" "}
        <Link href="/echo" className="text-[var(--esi-accent)] underline">
          Add Echo Setup
        </Link>
        {" · "}
        <Link href="/models/ooo" className="text-[var(--esi-accent)] underline">
          OOO Setup
        </Link>
      </p>
      <CadHostSetupTabs product="orwd" session={null} />
    </div>
  );
}
