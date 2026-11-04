import { describe, expect, it } from "vitest";
import {
  newWaitlistReferralCode,
  normalizeWaitlistRef,
  waitlistSharePath,
} from "@/lib/waitlist/referral";

describe("waitlist referral links", () => {
  it("builds a waitlist url that attributes the referrer", () => {
    expect(waitlistSharePath("k3m9n2pq")).toBe("/waitlist?ref=k3m9n2pq");
    expect(normalizeWaitlistRef(" FriendCode ")).toBe("friendcode");
    expect(normalizeWaitlistRef("nope!")).toBeNull();
    expect(normalizeWaitlistRef("short")).toBeNull();
  });

  it("makes an 8 character code", () => {
    const code = newWaitlistReferralCode(() => 0);
    expect(code).toHaveLength(8);
    expect(normalizeWaitlistRef(code)).toBe(code);
  });
});
