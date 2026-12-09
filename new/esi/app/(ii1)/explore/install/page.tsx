import type { Metadata } from "next";
import { headers } from "next/headers";
import { Ii1InstallGuide } from "@/components/explore/Ii1InstallGuide";
import { isDoudServing } from "@/lib/config/doud-domain-env";
import { titleForServingHost } from "@/lib/seo/doud-document-title";

export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get("host");
  const doud = isDoudServing(host);
  return {
    title: titleForServingHost(host, "II.I Phone · Aba OS · Esi"),
    description: doud
      ? "Install Doud on your phone."
      : "Install II.I Phone: Android APK or iPhone IPA (virtual Mac CI).",
    robots: { index: false, follow: false },
  };
}

export default function ExploreInstallPage() {
  return <Ii1InstallGuide />;
}
