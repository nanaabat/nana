import { CheckoutClient } from "@/components/pricing/CheckoutClient";
import { getCurrentUser } from "@/lib/auth/session";
import { parseCheckoutProduct, type CheckoutProduct } from "@/lib/pricing/checkout-product";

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
  const product: CheckoutProduct = parseCheckoutProduct(params.product);

  return (
    <CheckoutClient
      isLoggedIn={Boolean(user)}
      userEmail={user?.email}
      initialInviteCode={params.invite ?? ""}
      canceled={params.canceled === "1"}
      billingCycle="monthly"
      upgradeRequired={params.upgrade === "pro"}
      product={product}
    />
  );
}
