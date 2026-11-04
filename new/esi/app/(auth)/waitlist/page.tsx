import type { Metadata } from "next";
import { WaitlistClient } from "@/components/pricing/WaitlistClient";
import { WaitlistGotYou } from "@/components/pricing/WaitlistGotYou";
import { getCurrentUser } from "@/lib/auth/session";
import { normalizeWaitlistTierId } from "@/lib/pricing/waitlist-content";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import "@/app/got-you.css";

export const metadata: Metadata = buildPageMetadata({
  title: "DO U · Esi",
  description: "DO U Doud got you.",
  path: "/waitlist",
});

type WaitlistPageProps = {
  searchParams: Promise<{ tier?: string; ref?: string }>;
};

export default async function WaitlistPage({ searchParams }: WaitlistPageProps) {
  const params = await searchParams;
  const tierId = normalizeWaitlistTierId(params.tier?.trim());

  if (!tierId) {
    return <WaitlistGotYou referralCode={params.ref} />;
  }

  const user = await getCurrentUser();

  return (
    <WaitlistClient tierId={tierId} isLoggedIn={Boolean(user)} userEmail={user?.email} />
  );
}
