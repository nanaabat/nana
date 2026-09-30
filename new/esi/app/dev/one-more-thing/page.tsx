import type { Metadata } from "next";
import { LandingOneMoreThing } from "@/components/landing-aba/LandingOneMoreThing";

export const metadata: Metadata = {
  title: "Doud · one more thing",
  description: "Local study of the one more thing beat. Not live.",
  robots: { index: false, follow: false },
};

/** Local look only. Open /dev/one-more-thing and scroll. */
export default function OneMoreThingPage() {
  return (
    <main>
      <div style={{ height: "40vh" }} />
      <LandingOneMoreThing />
      <div style={{ height: "60vh" }} />
    </main>
  );
}
