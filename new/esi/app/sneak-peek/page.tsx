import type { Metadata } from "next";
import { MarketingEmailQueue } from "@/components/marketing/MarketingEmailQueue";
import { PublicMarketingShell } from "@/components/marketing/PublicMarketingShell";
import { SNEAK_PEEK_PATH } from "@/lib/nav/public-site-menu";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import { MARKETING_WAITLIST_TIER_SNEAK_PEEK } from "@/lib/waitlist/marketing-tiers";
import "@/app/public-marketing.css";

export const metadata: Metadata = buildPageMetadata({
  title: "Sneak Peek · Esi",
  description: "Get in line for a sneak peek. We will let you know when it is your turn.",
  path: SNEAK_PEEK_PATH,
});

type SneakPeekPageProps = {
  searchParams: Promise<{ ref?: string }>;
};

export default async function SneakPeekPage({ searchParams }: SneakPeekPageProps) {
  const params = await searchParams;

  return (
    <PublicMarketingShell>
      <MarketingEmailQueue
        tier={MARKETING_WAITLIST_TIER_SNEAK_PEEK}
        referralCode={params.ref}
        headline="Wanna sneak a peek?"
        subline="Get in line."
        ctaLabel="Get in Line"
        successHeadline="You're in line."
        successSubline="We'll let you know when it's your turn."
        formAriaLabel="Join the Sneak Peek line"
      />
    </PublicMarketingShell>
  );
}
