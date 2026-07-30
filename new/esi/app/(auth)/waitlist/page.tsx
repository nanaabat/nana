import { WaitlistClient } from "@/components/pricing/WaitlistClient";
import { getCurrentUser } from "@/lib/auth/session";
import { normalizeWaitlistTierId } from "@/lib/pricing/waitlist-content";

type WaitlistPageProps = {
  searchParams: Promise<{ tier?: string }>;
};

export default async function WaitlistPage({ searchParams }: WaitlistPageProps) {
  const params = await searchParams;
  const tierId = normalizeWaitlistTierId(params.tier?.trim());
  const user = await getCurrentUser();

  return (
    <WaitlistClient tierId={tierId} isLoggedIn={Boolean(user)} userEmail={user?.email} />
  );
}
