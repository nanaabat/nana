import { describe, expect, it } from "vitest";
import {
  deriveTesterBand,
  discountForBand,
  TESTER_DISCOUNT_LADDER,
  TESTER_DISCOUNT_LADDER_VERSION,
  PERFORMANCE_LAWS_GLOBAL,
  validateReviewPacket,
} from "@/lib/performance/frameworks";

describe("performance frameworks", () => {
  it("maps engagement-ish signals to bands", () => {
    expect(deriveTesterBand({ careStage: "silent" })).toBe("needs_focus");
    expect(deriveTesterBand({ careStage: "prompted" })).toBe("developing");
    expect(
      deriveTesterBand({ careStage: "reporting", reportsThisWeek: 1 }),
    ).toBe("strong");
    expect(
      deriveTesterBand({
        careStage: "engaged",
        reportsThisWeek: 2,
        hoursLoggedMinutes7d: 120,
      }),
    ).toBe("exceptional");
  });

  it("exposes a monotonic discount ladder with a version stamp", () => {
    const pcts = TESTER_DISCOUNT_LADDER.map((t) => t.discountPercent);
    expect(pcts).toEqual([0, 5, 15, 25]);
    expect(discountForBand("strong").discountPercent).toBe(15);
    expect(TESTER_DISCOUNT_LADDER_VERSION).toMatch(/^\d{4}-\d{2}-v\d+$/);
  });

  it("keeps company-wide laws Esi-owned (no external brand tags)", () => {
    const blob = JSON.stringify(PERFORMANCE_LAWS_GLOBAL).toLowerCase();
    for (const brand of ["google", "meta", "amazon", "tesla", "okr"]) {
      expect(blob.includes(brand)).toBe(false);
    }
  });

  it("allows draft packets without locking checks", () => {
    expect(
      validateReviewPacket({
        kind: "employee",
        submission: {},
        checklist: {},
        calibrated: false,
      }),
    ).toEqual([]);
  });

  it("requires written evidence + second reader before calibration", () => {
    const issues = validateReviewPacket({
      kind: "employee",
      submission: { shipped: "x", missed: "y", next: "z" },
      checklist: {
        goals_set: true,
        self_narrative: true,
        manager_narrative: true,
      },
      calibrated: true,
      calibratedBy: "author@tryesi.com",
      actorEmail: "author@tryesi.com",
    });
    expect(issues.some((i) => i.code === "calibrator_must_differ")).toBe(true);

    const ok = validateReviewPacket({
      kind: "employee",
      submission: { shipped: "x", missed: "y", next: "z" },
      checklist: {
        goals_set: true,
        self_narrative: true,
        manager_narrative: true,
      },
      calibrated: true,
      calibratedBy: "peer@tryesi.com",
      actorEmail: "author@tryesi.com",
    });
    expect(ok).toEqual([]);
  });

  it("blocks discount entitlements until calibrated", () => {
    const issues = validateReviewPacket({
      kind: "tester",
      submission: { best_catch: "issue-1" },
      checklist: { windows_kept: true, reports_filed: true },
      calibrated: false,
      recordTesterDiscount: true,
    });
    expect(issues.some((i) => i.code === "discount_needs_calibration")).toBe(true);
  });
});
