/**
 * Pause Stripe invoicing for all Doud Campus student subscriptions.
 *
 *   npx tsx scripts/pause-doud-campus-billing.ts
 */
import { isDoudCampusBillingDelayed } from "@/lib/doud-campus/billing-delay";
import { pauseAllDoudCampusStripeSubscriptions } from "@/lib/doud-campus/stripe-billing-pause";

async function main() {
  if (!isDoudCampusBillingDelayed()) {
    console.error("ESI_DOUD_CAMPUS_BILLING_ENABLED=true. Unset it before pausing campus billing.");
    process.exit(1);
  }
  const report = await pauseAllDoudCampusStripeSubscriptions();
  console.log(JSON.stringify(report, null, 2));
  if (report.errors.length) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
