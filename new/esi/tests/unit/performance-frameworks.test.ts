import { describe, expect, it } from "vitest";
import {
  deriveTesterBand,
  discountForBand,
  ESI_LAW_IDS,
  TESTER_DISCOUNT_LADDER,
  TESTER_DISCOUNT_LADDER_VERSION,
  PERFORMANCE_LAWS_GLOBAL,
  SUBJECT_FRAMEWORKS,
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

  it("ships the eight Esi Laws with stable ids", () => {
    expect(ESI_LAW_IDS).toEqual([
      "great-product",
      "simple-not-complex",
      "own-the-core",
      "stewards-and-rest",
      "truth-in-writing",
      "impact-not-activity",
      "neighbors-and-rewards",
      "admit-and-follow",
    ]);
    expect(PERFORMANCE_LAWS_GLOBAL).toHaveLength(8);
  });

  it("keeps company-wide laws Esi-owned (no external brand tags)", () => {
    const blob = JSON.stringify(PERFORMANCE_LAWS_GLOBAL).toLowerCase();
    for (const brand of ["google", "meta", "amazon", "tesla", "apple", "bible", "okr"]) {
      expect(blob.includes(brand)).toBe(false);
    }
  });

  it("bans em dashes in law and subject user-facing copy", () => {
    const blob = JSON.stringify({
      laws: PERFORMANCE_LAWS_GLOBAL,
      subjects: SUBJECT_FRAMEWORKS,
      ladder: TESTER_DISCOUNT_LADDER,
    });
    expect(blob.includes("\u2014")).toBe(false);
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
    const baseSubmission = {
      shipped: "x",
      owned: "y",
      said_no: "z",
      missed: "m",
      next: "n",
    };
    const baseChecklist = {
      goals_set: true,
      ownership_named: true,
      self_narrative: true,
      manager_narrative: true,
    };

    const issues = validateReviewPacket({
      kind: "employee",
      submission: baseSubmission,
      checklist: baseChecklist,
      calibrated: true,
      calibratedBy: "author@tryesi.com",
      actorEmail: "author@tryesi.com",
    });
    expect(issues.some((i) => i.code === "calibrator_must_differ")).toBe(true);

    const ok = validateReviewPacket({
      kind: "employee",
      submission: baseSubmission,
      checklist: baseChecklist,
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
