import type { Metadata } from "next";
import Image from "next/image";
import { MarketingEmailQueue } from "@/components/marketing/MarketingEmailQueue";
import { PublicMarketingShell } from "@/components/marketing/PublicMarketingShell";
import { BECOMING_DOUD_PATH } from "@/lib/nav/public-site-menu";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import { MARKETING_WAITLIST_TIER_BECOMING_DOUD } from "@/lib/waitlist/marketing-tiers";
import "@/app/public-marketing.css";

export const metadata: Metadata = buildPageMetadata({
  title: "Becoming Doud · Esi",
  description: "Early access to Becoming Doud. Join the line and we will reach out.",
  path: BECOMING_DOUD_PATH,
});

type BecomingDoudPageProps = {
  searchParams: Promise<{ ref?: string }>;
};

export default async function BecomingDoudPage({ searchParams }: BecomingDoudPageProps) {
  const params = await searchParams;

  return (
    <PublicMarketingShell>
      <div className="esi-becoming-doud">
        <figure className="esi-becoming-doud__figure">
          <Image
            src="/landing/doud-campus-chair.png"
            alt=""
            width={220}
            height={220}
            priority
          />
        </figure>
        <MarketingEmailQueue
          tier={MARKETING_WAITLIST_TIER_BECOMING_DOUD}
          referralCode={params.ref}
          headline="Becoming Doud"
          subline="Early access. One line, no checkout."
          ctaLabel="Join the line"
          successHeadline="You're on the Becoming Doud list."
          successSubline="We will email you when early access opens."
          formAriaLabel="Join the Becoming Doud early access line"
        />
      </div>
    </PublicMarketingShell>
  );
}
