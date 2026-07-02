"use client";

import { Suspense } from "react";
import { EchoCard } from "@/components/dashboard/EchoCard";

export function EchoPageClient() {
  return (
    <div className="esi-echo-page mx-auto max-w-3xl py-6">
      <Suspense fallback={<EchoCard signedIn defaultSetupOpen />}>
        <EchoCard signedIn defaultSetupOpen />
      </Suspense>
    </div>
  );
}
