import type { Metadata } from "next";
import { Ii1InstallGuide } from "@/components/explore/Ii1InstallGuide";

export const metadata: Metadata = {
  title: "II.I Phone · Aba OS · Esi",
  description: "Install II.I Phone: Android APK or iPhone IPA (virtual Mac CI).",
  robots: { index: false, follow: false },
};

export default function ExploreInstallPage() {
  return <Ii1InstallGuide />;
}
