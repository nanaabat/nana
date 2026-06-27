import { jsonOk } from "@/lib/api/http-error";
import { isStripeConfigured } from "@/lib/billing/stripe";

export async function GET(request: Request) {
  return jsonOk(request, { stripeConfigured: isStripeConfigured() });
}
