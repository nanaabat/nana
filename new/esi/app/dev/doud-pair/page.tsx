import type { Metadata } from "next";
import Link from "next/link";
import { DoudRememberPair } from "@/components/landing-aba/DoudRememberPair";
import "./doud-pair.css";

export const metadata: Metadata = {
  title: "Doud · remembers",
  description: "Local preview of two Doud feature stills. Not live.",
  robots: { index: false, follow: false },
};

/**
 * Local look. Open /dev/doud-pair.
 * The same pair is on the public landing desktop band.
 */
export default function DoudPairPreviewPage() {
  return (
    <div className="esi-doud-pair">
      <p className="esi-doud-pair__local">
        Local look. <Link href="/dev/doud-pair?esi-theme=light">Light</Link>
        <Link href="/dev/doud-pair?esi-theme=dark">Dark</Link>
        <Link href="/dev/doud-home">Doud home</Link>
      </p>
      <DoudRememberPair />
    </div>
  );
}
