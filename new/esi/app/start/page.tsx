import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { WaitlistJoin } from "@/components/pricing/WaitlistJoin";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import { isEsixvvHost, PHYSICAL_OS } from "@/lib/copy/physical-os";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import "@/app/got-you.css";

export const metadata: Metadata = buildPageMetadata({
  title: "Join · Esi",
  description: PHYSICAL_OS.line,
  path: "/start",
});

type StartPageProps = {
  searchParams: Promise<{ ref?: string }>;
};

/** Join on esixvv.com. Other hosts keep the Doud waitlist. */
export default async function StartPage({ searchParams }: StartPageProps) {
  const host = (await headers()).get("host");
  if (!isEsixvvHost(host)) redirect("/waitlist");
  const params = await searchParams;

  return (
    <div className="esi-gotyou">
      <LandingMeProvider>
        <LandingSiteHeader voice="esi-os" />
      </LandingMeProvider>
      <main className="esi-gotyou__main">
        <h1 className="esi-gotyou__title">Join</h1>
        <p>{PHYSICAL_OS.line}</p>
        <WaitlistJoin
          referralCode={params.ref}
          label="Join"
          shareBase="https://esixvv.com/start"
        />
      </main>
      <EsiSiteFooter variant="landing" />
    </div>
  );
}
