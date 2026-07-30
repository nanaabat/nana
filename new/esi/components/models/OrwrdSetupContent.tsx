"use client";

import Link from "next/link";
import { CadHostSetupTabs } from "@/components/cad/CadHostSetupTabs";

/** Orwrd model setup: Orwrd-only universal + per-CAD (no Echo setup on this page). */
export function OrwrdSetupContent() {
  return (
    <div className="flex flex-col gap-6">
      <CadHostSetupTabs product="orwd" session={null} />
      <p className="max-w-xl text-sm text-[var(--esi-text-muted)]">
        Prefer every entitled model at once?{" "}
        <Link href="/models/ooo" className="text-[var(--esi-accent)] underline">
          OOO Setup
        </Link>
        .
      </p>
    </div>
  );
}
