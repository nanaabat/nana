import { describe, expect, it } from "vitest";
import {
  formatOpsTodoPeriodLabel,
  isOpsTodoUndated,
  normalizeAnchorDate,
  opsTodoItemInPeriod,
  opsTodoPeriodRange,
  shiftOpsTodoAnchor,
} from "@/lib/admin/ops-todo-period";

describe("ops-todo-period", () => {
  it("normalizes blank anchors to today ET", () => {
    const today = normalizeAnchorDate();
    expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(normalizeAnchorDate("2026-07-13")).toBe("2026-07-13");
    expect(normalizeAnchorDate("nope")).toBe(today);
  });

  it("builds day / week / month ranges", () => {
    expect(opsTodoPeriodRange("day", "2026-07-15")).toEqual({
      startDate: "2026-07-15",
      endDate: "2026-07-15",
    });
    // 2026-07-15 is Wednesday; week starts Monday 13
    expect(opsTodoPeriodRange("week", "2026-07-15")).toEqual({
      startDate: "2026-07-13",
      endDate: "2026-07-19",
    });
    expect(opsTodoPeriodRange("month", "2026-07-15")).toEqual({
      startDate: "2026-07-01",
      endDate: "2026-07-31",
    });
  });

  it("shifts anchors by period", () => {
    expect(shiftOpsTodoAnchor("day", "2026-07-15", 1)).toBe("2026-07-16");
    expect(shiftOpsTodoAnchor("week", "2026-07-15", -1)).toBe("2026-07-08");
    expect(shiftOpsTodoAnchor("month", "2026-01-31", 1)).toBe("2026-02-28");
  });

  it("filters dated vs undated", () => {
    const range = opsTodoPeriodRange("week", "2026-07-15");
    expect(
      opsTodoItemInPeriod({ due_on: "2026-07-14", starts_at: null }, range),
    ).toBe(true);
    expect(
      opsTodoItemInPeriod({ due_on: "2026-07-20", starts_at: null }, range),
    ).toBe(false);
    expect(isOpsTodoUndated({ due_on: null, starts_at: null })).toBe(true);
    expect(
      formatOpsTodoPeriodLabel("week", range).includes("to"),
    ).toBe(true);
  });
});
