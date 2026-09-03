"use client";

import { Suspense } from "react";
import { EchoCard } from "@/components/dashboard/EchoCard";

/** Models → Echo: usage and time machine, not the CAD installer (that is /dood). */
export function EchoPageClient() {
  return (
    <div className="esi-echo-page mx-auto max-w-3xl py-6">
      <Suspense fallback={<EchoCard signedIn />}>
        <EchoCard signedIn />
      </Suspense>
    </div>
  );
}
