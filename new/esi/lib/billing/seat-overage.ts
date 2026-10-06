import { getStripe, isStripeConfigured } from "@/lib/billing/stripe";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export type SeatOverageLine = {
  kind: "storage" | "geometry";
  units: number;
  cents: number;
  description: string;
};

async function createInvoiceItem(input: {
  subscriptionId: string;
  cents: number;
  description: string;
}): Promise<string | null> {
  if (!isStripeConfigured() || !input.subscriptionId || input.cents <= 0) return null;
  const stripe = getStripe();
  const subscription = await stripe.subscriptions.retrieve(input.subscriptionId);
  const customer =
    typeof subscription.customer === "string" ? subscription.customer : subscription.customer?.id;
  if (!customer) return null;
  const item = await stripe.invoiceItems.create({
    customer,
    subscription: input.subscriptionId,
    amount: input.cents,
    currency: "usd",
    description: input.description,
  });
  return item.id;
}

/** Record the overage and add it to the next Stripe invoice when the subscription is connected. */
export async function billSeatOverage(input: {
  subscriptionId: string | null;
  enterpriseId: string | null;
  teamId: string | null;
  lines: SeatOverageLine[];
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  for (const line of input.lines) {
    if (line.cents <= 0) continue;
    let stripeId: string | null = null;
    if (input.subscriptionId) {
      try {
        stripeId = await createInvoiceItem({
          subscriptionId: input.subscriptionId,
          cents: line.cents,
          description: line.description,
        });
      } catch (error) {
        console.error("[seat-overage]", error instanceof Error ? error.message : "invoice item failed");
      }
    }
    const { error } = await admin.from("customer_usage_charges").insert({
      enterprise_id: input.enterpriseId,
      team_id: input.teamId,
      subscription_id: input.subscriptionId,
      kind: line.kind,
      units: line.units,
      cents: line.cents,
      description: line.description,
      stripe_invoice_item_id: stripeId,
    });
    if (error && !/customer_usage_charges|relation|does not exist|schema cache/i.test(error.message)) {
      console.error("[seat-overage]", error.message);
    }
  }
}

export async function flushPendingSeatCharges(subscriptionId: string | null): Promise<void> {
  if (!subscriptionId || !isStripeConfigured()) return;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  const { data, error } = await admin
    .from("customer_usage_charges")
    .select("id, cents, description")
    .eq("subscription_id", subscriptionId)
    .is("stripe_invoice_item_id", null)
    .limit(20);
  if (error || !data) return;
  for (const row of data as { id: string; cents: number; description: string }[]) {
    try {
      const stripeId = await createInvoiceItem({
        subscriptionId,
        cents: row.cents,
        description: row.description,
      });
      if (!stripeId) continue;
      await admin.from("customer_usage_charges").update({ stripe_invoice_item_id: stripeId }).eq("id", row.id);
    } catch (err) {
      console.error("[seat-overage]", err instanceof Error ? err.message : "flush failed");
    }
  }
}

export async function pendingOverageCents(input: {
  enterpriseId: string | null;
  teamId: string | null;
}): Promise<number> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin || (!input.enterpriseId && !input.teamId)) return 0;
  const query = admin.from("customer_usage_charges").select("cents").is("stripe_invoice_item_id", null).limit(200);
  const { data, error } = input.enterpriseId
    ? await query.eq("enterprise_id", input.enterpriseId)
    : await query.eq("team_id", input.teamId);
  if (error || !data) return 0;
  return (data as { cents: number }[]).reduce((sum, row) => sum + Number(row.cents || 0), 0);
}
