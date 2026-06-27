import { WaitlistClient } from "@/components/pricing/WaitlistClient";
import { getCurrentUser } from "@/lib/auth/session";
import { isWaitlistTier } from "@/lib/pricing/waitlist-content";
import type { PricingTierId } from "@/lib/pricing/tiers";

type WaitlistPageProps = {
  searchParams: Promise<{ tier?: string }>;
};

export default async function WaitlistPage({ searchParams }: WaitlistPageProps) {
  const params = await searchParams;
  const rawTier = params.tier?.trim();
  const tierId = isWaitlistTier(rawTier) ? (rawTier as PricingTierId) : null;
  const user = await getCurrentUser();

  return (
    <WaitlistClient tierId={tierId} isLoggedIn={Boolean(user)} userEmail={user?.email} />
  );
}
