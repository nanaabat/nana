import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { EsiOsPage } from "@/components/esi-os/EsiOsPage";
import { isEsiOsPreviewHost } from "@/lib/esi-os/surface";

export const metadata: Metadata = {
  title: { absolute: "Esi" },
  description:
    "The operating system for physical systems. Making the physical world programmable, intelligent and coordinated.",
  robots: { index: false, follow: false },
};

/** Preview-only route. Production hosts, including esixvv.com, 404 here. */
export default async function EsiOsPreviewPage() {
  const host = ((await headers()).get("host") ?? "").split(":")[0];
  if (!isEsiOsPreviewHost(host)) notFound();
  return <EsiOsPage />;
}
