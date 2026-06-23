import { redirect } from "next/navigation";
import { CheckoutClient } from "@/components/pricing/CheckoutClient";
import { getCurrentUser } from "@/lib/auth/session";

type CheckoutPageProps = {
  searchParams: Promise<{ invite?: string; canceled?: string; cycle?: string; upgrade?: string }>;
};

export default async function CheckoutPage({ searchParams }: CheckoutPageProps) {
  const params = await searchParams;
  const user = await getCurrentUser();
  const billingCycle = params.cycle === "yearly" ? "yearly" : "monthly";

  return (
    <CheckoutClient
      isLoggedIn={Boolean(user)}
      userEmail={user?.email}
      initialInviteCode={params.invite ?? ""}
      canceled={params.canceled === "1"}
      billingCycle={billingCycle}
      upgradeRequired={params.upgrade === "pro"}
    />
  );
}
