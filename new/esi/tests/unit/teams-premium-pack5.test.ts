import { describe, expect, it } from "vitest";

import { generateTeamPremiumPack5Code } from "@/lib/db/team-premium-pack5-invite";
import { isPoolInviteCode } from "@/lib/db/invite-codes";
import { teamsCheckoutCharge } from "@/lib/billing/teams-checkout-charge";
import {
  teamsCheckoutSubtotalUsd,
  TEAMS_PREMIUM_PACK5_MONTHLY_USD,
  TEAMS_PREMIUM_PACK5_SEATS,
} from "@/lib/pricing/teams-plans";

describe("teams-premium-pack5", () => {
  it("charges $300 flat for 5 Core Plus seats", () => {
    expect(teamsCheckoutSubtotalUsd("teams-premium-pack5")).toBe(
      TEAMS_PREMIUM_PACK5_MONTHLY_USD
    );
    const charge = teamsCheckoutCharge("teams-premium-pack5");
    expect(charge.quantity).toBe(TEAMS_PREMIUM_PACK5_SEATS);
    expect(charge.unitAmount).toBe(6000);
    expect(charge.chargeableUsd).toBe(300);
    expect(charge.processingFeeUsd).toBe(0);
  });

  it("mints TPACK pool-shaped invite codes", () => {
    const code = generateTeamPremiumPack5Code();
    expect(isPoolInviteCode(code)).toBe(true);
    expect(code.startsWith("TPACK-")).toBe(true);
  });
});
