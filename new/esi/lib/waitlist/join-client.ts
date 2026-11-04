import { readApiJson } from "@/lib/api/read-api-json";
import {
  formatWaitlistDisplayPosition,
  waitlistDisplayNumberFromPayload,
} from "@/lib/waitlist/display-position";
import type { MarketingWaitlistTierId } from "@/lib/waitlist/marketing-tiers";

export type WaitlistJoined = {
  displayPosition: number;
  displayLabel: string;
  shareUrl: string;
  referralCode: string;
  referralCount: number;
  alreadyRegistered: boolean;
};

export async function joinWaitlist(input: {
  tier: MarketingWaitlistTierId;
  email?: string;
  ref?: string | null;
  social?: string;
  years?: 1 | 2 | 3 | null;
}): Promise<{ ok: true; joined: WaitlistJoined } | { ok: false; error: string }> {
  try {
    const res = await fetch("/api/waitlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tier: input.tier,
        email: input.email?.trim() ?? "",
        ...(input.ref ? { ref: input.ref } : {}),
        ...(input.social?.trim() ? { social: input.social.trim() } : {}),
        ...(input.years ? { years: input.years } : {}),
      }),
    });
    const parsed = await readApiJson(res);
    if (!parsed.ok) return { ok: false, error: parsed.error };
    const displayPosition = waitlistDisplayNumberFromPayload(parsed.data);
    const shareUrl = typeof parsed.data.share_url === "string" ? parsed.data.share_url : "";
    const referralCode = typeof parsed.data.referral_code === "string" ? parsed.data.referral_code : "";
    const referralCount = Number(parsed.data.referral_count ?? 0);
    if (displayPosition == null || !shareUrl) {
      return { ok: false, error: "Could not join the line. Try again." };
    }
    return {
      ok: true,
      joined: {
        displayPosition,
        displayLabel: formatWaitlistDisplayPosition(displayPosition),
        shareUrl,
        referralCode,
        referralCount: Number.isFinite(referralCount) ? Math.max(0, Math.floor(referralCount)) : 0,
        alreadyRegistered: parsed.data.already_registered === true,
      },
    };
  } catch {
    return { ok: false, error: "Could not join the line. Try again." };
  }
}
