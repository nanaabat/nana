import { env } from "@/config/env";
import { getStripe, isStripeConfigured } from "@/lib/billing/stripe";
import { DOUD_CAMPUS_STUDENT_PRICE_CENTS } from "@/lib/doud-campus/program";

function appUrl(path: string): string {
  const base = env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Student Beta access only. No invite code. Not the $33.99 Pro Beta price. */
export async function createDoudCampusStudentCheckout(params: {
  userId: string;
  email: string;
}): Promise<{ url: string }> {
  if (!isStripeConfigured()) {
    throw new Error("stripe_not_configured");
  }
  const stripe = getStripe();
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer_email: params.email,
    client_reference_id: params.userId,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: DOUD_CAMPUS_STUDENT_PRICE_CENTS,
          recurring: { interval: "month" },
          product_data: {
            name: "Student Beta access",
            description: "Doud Campus student beta. .edu students only.",
          },
        },
      },
    ],
    metadata: {
      user_id: params.userId,
      product: "doud_campus_student",
      billing_cycle: "monthly",
    },
    subscription_data: {
      metadata: {
        user_id: params.userId,
        product: "doud_campus_student",
      },
    },
    success_url: appUrl("/doudcampus?checkout=success"),
    cancel_url: appUrl("/doudcampus?checkout=canceled"),
  });
  if (!session.url) throw new Error("checkout_session_missing_url");
  return { url: session.url };
}
