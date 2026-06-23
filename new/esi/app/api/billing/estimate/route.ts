import { jsonOk } from "@/lib/api/http-error";
import { estimateCheckout } from "@/lib/billing/checkout-estimate";
import type { BillingCycle } from "@/lib/pricing/tiers";

function geoFromRequest(request: Request): { country: string; region: string } {
  const url = new URL(request.url);
  const country =
    url.searchParams.get("country")?.toUpperCase() ||
    request.headers.get("x-vercel-ip-country")?.toUpperCase() ||
    request.headers.get("cf-ipcountry")?.toUpperCase() ||
    "US";
  const region =
    url.searchParams.get("region")?.toUpperCase() ||
    request.headers.get("x-vercel-ip-country-region")?.toUpperCase() ||
    "";
  return { country, region };
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const billingCycle: BillingCycle = url.searchParams.get("cycle") === "yearly" ? "yearly" : "monthly";
  const complimentary = url.searchParams.get("complimentary") === "1";
  const overrideCountry = url.searchParams.get("country");
  const overrideRegion = url.searchParams.get("region");
  const detected = geoFromRequest(request);

  const country = overrideCountry?.toUpperCase() || detected.country;
  const region = overrideRegion?.toUpperCase() ?? detected.region;

  const estimate = estimateCheckout({
    billingCycle,
    country,
    region,
    complimentary,
  });

  return jsonOk(request, {
    ...estimate,
    detected: { country: detected.country, region: detected.region },
    billingCycle,
  });
}
