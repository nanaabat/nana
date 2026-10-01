import { notFound, redirect } from "next/navigation";
import { CheckoutClient } from "@/components/pricing/CheckoutClient";
import { DoudCampusCheckout } from "@/components/doud-campus/DoudCampusCheckout";
import { getCurrentUser } from "@/lib/auth/session";
import { doudCampusSurfaceOpen, userPaidDoudCampus } from "@/lib/doud-campus/access";
import { DOUD_CAMPUS_OPENING_PATH } from "@/lib/doud-campus/opening";
import {
  DOUD_CAMPUS_CHECKOUT_PRODUCT,
  DOUD_CAMPUS_FIRST_MONTH_FREE,
  DOUD_CAMPUS_PRICING_PATH,
  doudCampusCheckoutPlan,
  type DoudCampusCheckoutId,
} from "@/lib/doud-campus/program";
import { resolveDoudCampusSignupForUser } from "@/lib/doud-campus/resolve-signup";
import { parseCheckoutProduct, type CheckoutProduct } from "@/lib/pricing/checkout-product";

type CheckoutPageProps = {
  searchParams: Promise<{
    invite?: string;
    canceled?: string;
    cycle?: string;
    upgrade?: string;
    product?: string;
    plan?: string;
  }>;
};

export default async function CheckoutPage({ searchParams }: CheckoutPageProps) {
  const params = await searchParams;
  const user = await getCurrentUser();
  const rawProduct = (params.product ?? "").trim().toLowerCase();
  if (rawProduct === DOUD_CAMPUS_CHECKOUT_PRODUCT || rawProduct === "doud_campus") {
    const plan = doudCampusCheckoutPlan(params.plan);
    let firstMonthFree = DOUD_CAMPUS_FIRST_MONTH_FREE;
    if (user?.email) {
      if (!(await doudCampusSurfaceOpen(user.email))) notFound();
      const signup = await resolveDoudCampusSignupForUser({ id: user.id, email: user.email });
      if (!signup) redirect("/joindoudcampus");
      if (await userPaidDoudCampus(user.id)) redirect(DOUD_CAMPUS_OPENING_PATH);
      if (!plan) redirect(DOUD_CAMPUS_PRICING_PATH);
      firstMonthFree = DOUD_CAMPUS_FIRST_MONTH_FREE || Boolean(signup.firstMonthWaivedAt);
    }
    return (
      <DoudCampusCheckout
        planId={(plan?.id ?? null) as DoudCampusCheckoutId | null}
        userEmail={user?.email ?? null}
        firstMonthFree={firstMonthFree}
      />
    );
  }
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
