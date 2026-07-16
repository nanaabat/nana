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

function parseProduct(raw: string | undefined): CheckoutProduct {
  if (raw === "gos") return "gos";
  if (raw === "teams-core") return "teams-core";
  return "beta-test";
}

export default async function CheckoutPage({ searchParams }: CheckoutPageProps) {
  const params = await searchParams;
  const user = await getCurrentUser();
  const product = parseProduct(params.product);
  const billingCycle =
    product === "gos" || product === "teams-core"
      ? "monthly"
      : params.cycle === "yearly"
        ? "yearly"
        : "monthly";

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
