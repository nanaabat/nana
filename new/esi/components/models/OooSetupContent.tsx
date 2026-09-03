"use client";

import Link from "next/link";
import type { OooSessionPayload } from "@/lib/ooo/session";
import { CadHostSetupTabs } from "@/components/cad/CadHostSetupTabs";

/** Dood install hub. Keep copy short. */
export function OooSetupContent({ session }: { session: OooSessionPayload | null }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="max-w-xl">
        <h1 className="text-2xl font-semibold text-[var(--esi-text)]">Dood</h1>
        <p className="mt-2 text-sm text-[var(--esi-text-muted)]">
          Install once for Rhino, Revit, or Illustrator.{" "}
          <Link href="/echo" className="text-[var(--esi-accent)] underline">
            Echo
          </Link>
          {" · "}
          <Link href="/desk" className="text-[var(--esi-accent)] underline">
            Desk
          </Link>
        </p>
      </div>

      <CadHostSetupTabs product="ooo" session={session} />
    </div>
  );
}
