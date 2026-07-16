import { CheckoutClient } from "@/components/pricing/CheckoutClient";
import { getCurrentUser } from "@/lib/auth/session";
import type { CheckoutProduct } from "@/lib/pricing/tiers";

type CheckoutPageProps = {
  searchParams: Promise<{
    invite?: string;
    canceled?: string;
    cycle?: string;
    upgrade?: string;
    product?: string;
  }>;
};

export default async function CheckoutPage({ searchParams }: CheckoutPageProps) {
  const params = await searchParams;
  const user = await getCurrentUser();
  const product: CheckoutProduct = params.product === "gos" ? "gos" : "beta-test";
  const billingCycle =
    product === "gos" ? "monthly" : params.cycle === "yearly" ? "yearly" : "monthly";

  return (
    <CheckoutClient
      isLoggedIn={Boolean(user)}
      userEmail={user?.email}
      initialInviteCode={params.invite ?? ""}
      canceled={params.canceled === "1"}
      billingCycle={billingCycle}
      upgradeRequired={params.upgrade === "pro"}
      product={product}
    />
  );
}
