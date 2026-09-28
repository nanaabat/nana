import type { Metadata } from "next";
import { CareersShell } from "@/components/careers/CareersShell";
import { MeetDoudBooker } from "@/components/doud-meet/MeetDoudBooker";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import "@/app/doud-campus.css";
import "./meet-doud.css";

export const metadata: Metadata = buildPageMetadata({
  title: "Meet Doud",
  description: "Pick a time to meet Doud. 30 minutes, Eastern Time.",
  path: "/meet-doud",
});

export default function MeetDoudPage() {
  return (
    <CareersShell>
      <div className="esi-meet-doud">
        <MeetDoudBooker />
      </div>
    </CareersShell>
  );
}
