"use client";

import { CadHostSetupTabs } from "@/components/cad/CadHostSetupTabs";
import type { OooSessionPayload } from "@/lib/ooo/session";

type Props = {
  session: OooSessionPayload | null;
};

/** Echo page: Dood install. Echo is the model copy on this route. */
export function EchoHostSetupTabs({ session }: Props) {
  return <CadHostSetupTabs product="echo" session={session} />;
}
