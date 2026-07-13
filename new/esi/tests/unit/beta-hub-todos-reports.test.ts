import { describe, expect, it } from "vitest";
import {
  LEAD_TODO_TEMPLATES,
  TESTER_TODO_TEMPLATES,
  daysUntil,
  isUrgentForTestingDay,
  nextDateForWeekday,
  nextTestingDayFromWindows,
} from "@/lib/beta/todos";
import {
  BETA_HUB_CORRELATION_ID,
  mapIssueEnumsForLegacyDb,
} from "@/lib/db/program-issues";
import {
  BETA_REPORT_QUICK_CHIPS,
  ISSUE_CATEGORIES,
  ISSUE_PRODUCTS,
  isIssueCategory,
  isIssueProduct,
} from "@/lib/issues/types";

describe("beta hub todos", () => {
  it("exposes tester and lead templates", () => {
    expect(TESTER_TODO_TEMPLATES.some((t) => t.key === "testing_day")).toBe(true);
    expect(LEAD_TODO_TEMPLATES.some((t) => t.key === "run_session")).toBe(true);
  });

  it("computes next weekday and urgency", () => {
    const monday = new Date("2026-07-13T15:00:00"); // Monday
    const wed = nextDateForWeekday(3, monday);
    expect(wed.getDay()).toBe(3);
    expect(daysUntil(wed, monday)).toBe(2);
    const windows = nextTestingDayFromWindows([{ weekday: 3, hour: 10 }], monday);
    expect(windows?.label).toContain("Wednesday");
    const template = TESTER_TODO_TEMPLATES.find((t) => t.key === "connect_test")!;
    expect(isUrgentForTestingDay(template, 2)).toBe(true);
    expect(isUrgentForTestingDay(template, 5)).toBe(false);
  });
});

describe("beta hub report enums", () => {
  it("includes Echo/OOO and design/praise categories", () => {
    expect(isIssueProduct("echo")).toBe(true);
    expect(isIssueProduct("chronicle")).toBe(true);
    expect(isIssueProduct("billing")).toBe(true);
    expect(isIssueCategory("design")).toBe(true);
    expect(isIssueCategory("praise")).toBe(true);
    expect(ISSUE_PRODUCTS).toContain("desktop");
    expect(ISSUE_CATEGORIES).toContain("feature");
    expect(BETA_REPORT_QUICK_CHIPS[0].product).toBe("echo");
  });

  it("maps expanded enums onto legacy check constraints for pre-migration DBs", () => {
    expect(mapIssueEnumsForLegacyDb({ product: "chronicle", category: "design" })).toEqual({
      product: "system",
      category: "ux",
    });
    expect(mapIssueEnumsForLegacyDb({ product: "echo", category: "bug" })).toEqual({
      product: "echo",
      category: "bug",
    });
    expect(mapIssueEnumsForLegacyDb({ product: "desktop", category: "praise" })).toEqual({
      product: "system",
      category: "other",
    });
    expect(BETA_HUB_CORRELATION_ID).toBe("beta_hub");
  });
});
