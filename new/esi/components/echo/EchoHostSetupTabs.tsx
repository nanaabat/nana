"use client";

import { CadHostSetupTabs } from "@/components/cad/CadHostSetupTabs";
import type { OooSessionPayload } from "@/lib/ooo/session";

type Props = {
  session: OooSessionPayload | null;
};

/** Echo page CAD hosts: universal Echo install + per-CAD. */
export function EchoHostSetupTabs({ session }: Props) {
  return <CadHostSetupTabs product="echo" session={session} useEchoUnified />;
}
