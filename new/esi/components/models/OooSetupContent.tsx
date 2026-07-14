"use client";

import Link from "next/link";
import { CadHostSetupTabs } from "@/components/cad/CadHostSetupTabs";
import type { OooSessionPayload } from "@/lib/ooo/session";

/** OOO models tab: all entitled products + universal / per-CAD OOO setup only. */
export function OooSetupContent({ session }: { session: OooSessionPayload | null }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="max-w-xl">
        <h1 className="text-2xl font-semibold text-[var(--esi-text)]">OOO</h1>
        <p className="mt-2 text-sm text-[var(--esi-text-muted)]">
          All models for this account. Prefer a single model? Use{" "}
          <Link href="/echo" className="text-[var(--esi-accent)] underline">
            Echo
          </Link>
          ,{" "}
          <Link href="/models/mist" className="text-[var(--esi-accent)] underline">
            Mist
          </Link>
          , or{" "}
          <Link href="/models/orwrd" className="text-[var(--esi-accent)] underline">
            Orwrd
          </Link>{" "}
          instead.
        </p>
      </div>

      <CadHostSetupTabs product="ooo" session={session} />
    </div>
  );
}
