import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { CareersShell } from "@/components/careers/CareersShell";
import { MeetDoudBooker } from "@/components/doud-meet/MeetDoudBooker";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import { isEsixvvHost, PHYSICAL_OS } from "@/lib/copy/physical-os";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import "@/app/doud-campus.css";
import "@/app/meet-doud/meet-doud.css";

export const metadata: Metadata = buildPageMetadata({
  title: "Book a time · Esi",
  description: PHYSICAL_OS.line,
  path: "/book",
});

/** Book a time on esixvv.com. Other hosts keep Meet Doud. */
export default async function BookPage() {
  const host = (await headers()).get("host");
  if (!isEsixvvHost(host)) redirect("/meet-doud");

  return (
    <>
      <CareersShell voice="esi-os">
        <div className="esi-meet-doud esi-beta-program esi-beta-program--campus">
          <div className="esi-careers-hero-grid">
            <div className="esi-careers-hero-grid__copy">
              <h1 className="esi-careers-hero-grid__line">Book a time.</h1>
              <p className="esi-meet-doud__duration">30 minutes. Eastern Time.</p>
              <p className="esi-careers-hero-grid__body">{PHYSICAL_OS.line}</p>
            </div>
            <div className="esi-careers-hero-grid__visual">
              <div className="esi-careers-hero-grid__visual-frame">
                <MeetDoudBooker doneKicker="Esi" />
              </div>
            </div>
          </div>
        </div>
      </CareersShell>
      <EsiSiteFooter variant="landing" />
    </>
  );
}
