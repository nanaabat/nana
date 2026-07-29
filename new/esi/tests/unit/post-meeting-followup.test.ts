import { describe, expect, it } from "vitest";
import { isPreAgreementMiss } from "@/lib/beta/post-meeting-followup";

describe("isPreAgreementMiss", () => {
  it("treats pending without agreement email as a miss candidate", () => {
    expect(
      isPreAgreementMiss({
        stage: "pending",
        name: "Alex",
        requestId: "1",
        status: "pending",
        agreementEmailSentAt: null,
      }),
    ).toBe(true);
  });

  it("skips once agreement was sent", () => {
    expect(
      isPreAgreementMiss({
        stage: "agreement_sent",
        name: "Alex",
        requestId: "1",
        status: "agreement_sent",
        agreementEmailSentAt: "2026-07-21T12:00:00Z",
      }),
    ).toBe(false);
  });

  it("skips accepted testers", () => {
    expect(
      isPreAgreementMiss({
        stage: "testing",
        name: "Alex",
        requestId: "1",
        status: "accepted",
        agreementEmailSentAt: "2026-07-21T12:00:00Z",
      }),
    ).toBe(false);
  });
});
