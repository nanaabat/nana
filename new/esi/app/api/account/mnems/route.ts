/**
 * Account Mnems snapshot for Usage / Spending / vault pride.
 * GET /api/account/mnems
 */

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { buildDashboardUsageSnapshot } from "@/lib/dashboard/model-usage";
import { vaultPrideStreaksFromDays } from "@/lib/projects/vault-pride-streaks";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const usage = await buildDashboardUsageSnapshot({
    userId: user.id,
    email: user.email,
    extraModels: true,
  });

  const streaks = vaultPrideStreaksFromDays(
    usage.mnems.burnDays.map((d) => ({ date: d.date, count: d.count }))
  );

  return NextResponse.json({
    plan: usage.plan,
    planLabel: usage.planLabel,
    planPriceUsd: usage.planPriceUsd,
    mnems: usage.mnems,
    streaks,
  });
}
