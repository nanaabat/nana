import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { WaitlistClient } from "@/components/pricing/WaitlistClient";
import { WaitlistGotYou } from "@/components/pricing/WaitlistGotYou";
import { getCurrentUser } from "@/lib/auth/session";
import { isDoudServing } from "@/lib/config/doud-domain-env";
import { normalizeWaitlistTierId } from "@/lib/pricing/waitlist-content";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import "@/app/got-you.css";

export const metadata: Metadata = buildPageMetadata({
  title: "Join Douds",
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
    const host = (await headers()).get("host");
    const doud = isDoudServing(host);
    if (doud) {
      const signedIn = await getCurrentUser();
      if (signedIn) redirect("/welcome");
    }
    return <WaitlistGotYou referralCode={params.ref} account={doud} />;
  }

  const user = await getCurrentUser();

  return (
    <WaitlistClient tierId={tierId} isLoggedIn={Boolean(user)} userEmail={user?.email} />
  );
}
