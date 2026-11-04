/** Marketing waitlists stored in waitlist_signups.tier (text), separate from pricing tiers. */

export const MARKETING_WAITLIST_TIER_SNEAK_PEEK = "sneak-peek";
export const MARKETING_WAITLIST_TIER_BECOMING_DOUD = "becoming-doud";

const MARKETING_WAITLIST_TIERS = new Set<string>([
  MARKETING_WAITLIST_TIER_SNEAK_PEEK,
  MARKETING_WAITLIST_TIER_BECOMING_DOUD,
]);

export type MarketingWaitlistTierId =
  | typeof MARKETING_WAITLIST_TIER_SNEAK_PEEK
  | typeof MARKETING_WAITLIST_TIER_BECOMING_DOUD;

export function isMarketingWaitlistTierId(
  tierId: string | null | undefined,
): tierId is MarketingWaitlistTierId {
  return Boolean(tierId && MARKETING_WAITLIST_TIERS.has(tierId));
}

export function marketingWaitlistTierLabel(tierId: MarketingWaitlistTierId): string {
  if (tierId === MARKETING_WAITLIST_TIER_SNEAK_PEEK) return "Sneak Peek";
  return "Becoming Doud";
}
