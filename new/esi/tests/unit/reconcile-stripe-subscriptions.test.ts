import { describe, expect, it } from "vitest";
import {
  pickPreferredStripeSubscription,
  resolveStripeProductKey,
  subscriptionNeedsStripeRepair,
} from "@/lib/billing/reconcile-stripe-subscriptions";
import type Stripe from "stripe";

function sub(partial: Partial<Stripe.Subscription> & { id: string; status: Stripe.Subscription.Status }) {
  return partial as Stripe.Subscription;
}

describe("resolveStripeProductKey", () => {
  it("reads subscription metadata.product", () => {
    expect(
      resolveStripeProductKey(
        sub({
          id: "sub_1",
          status: "active",
          metadata: { product: "pro_beta" },
        })
      )
    ).toBe("pro_beta");
  });

  it("reads price esi_product metadata", () => {
    expect(
      resolveStripeProductKey(
        sub({
          id: "sub_2",
          status: "active",
          metadata: {},
          items: {
            object: "list",
            data: [
              {
                id: "si_1",
                object: "subscription_item",
                price: {
                  id: "price_1",
                  object: "price",
                  metadata: { esi_product: "pro-beta" },
                } as Stripe.Price,
              } as Stripe.SubscriptionItem,
            ],
            has_more: false,
            url: "",
          },
        })
      )
    ).toBe("pro-beta");
  });

  it("defaults legacy subs to pro_beta", () => {
    expect(
      resolveStripeProductKey(
        sub({
          id: "sub_3",
          status: "active",
          metadata: {},
        })
      )
    ).toBe("pro_beta");
  });
});

describe("pickPreferredStripeSubscription", () => {
  it("prefers active over trialing", () => {
    const picked = pickPreferredStripeSubscription([
      sub({ id: "a", status: "trialing" }),
      sub({ id: "b", status: "active" }),
    ]);
    expect(picked?.id).toBe("b");
  });
});

describe("subscriptionNeedsStripeRepair", () => {
  it("repairs missing rows (post wipe)", () => {
    expect(subscriptionNeedsStripeRepair(null)).toBe(true);
  });

  it("skips active seats", () => {
    expect(
      subscriptionNeedsStripeRepair({
        status: "active",
        stripe_customer_id: "cus_1",
        stripe_subscription_id: "sub_1",
        current_period_end: null,
      })
    ).toBe(false);
  });

  it("repairs inactive Stripe mirrors", () => {
    expect(
      subscriptionNeedsStripeRepair({
        status: "canceled",
        stripe_customer_id: "cus_1",
        stripe_subscription_id: "sub_1",
        current_period_end: null,
      })
    ).toBe(true);
  });

  it("does not Stripe-heal complimentary-only inactive seats", () => {
    expect(
      subscriptionNeedsStripeRepair({
        status: "canceled",
        stripe_customer_id: null,
        stripe_subscription_id: null,
        current_period_end: "2020-01-01T00:00:00.000Z",
      })
    ).toBe(false);
  });
});
