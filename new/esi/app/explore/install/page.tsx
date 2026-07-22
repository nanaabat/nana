import type { Metadata } from "next";
import { Ii1InstallGuide } from "@/components/explore/Ii1InstallGuide";

export const metadata: Metadata = {
  title: "Install II.I · Esi",
  description: "Add II.I Explore to your iPhone or Android Home Screen.",
  robots: { index: false, follow: false },
};

export default function ExploreInstallPage() {
  return <Ii1InstallGuide />;
}
