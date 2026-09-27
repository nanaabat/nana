import { describe, expect, test } from "vitest";
import {
  ALLOWED_ANALYTICS_EVENTS,
  normalizeCommandName,
} from "@/lib/analytics/allowed-events";

describe("allowed analytics events", () => {
  test("accepts Echo product events Rhino already emits", () => {
    expect(ALLOWED_ANALYTICS_EVENTS.has("record.submitted")).toBe(true);
    expect(ALLOWED_ANALYTICS_EVENTS.has("echo.seal")).toBe(true);
    expect(ALLOWED_ANALYTICS_EVENTS.has("echo.compare.on")).toBe(true);
    expect(ALLOWED_ANALYTICS_EVENTS.has("command.used")).toBe(true);
    expect(ALLOWED_ANALYTICS_EVENTS.has("tip_cad.committed")).toBe(true);
    expect(ALLOWED_ANALYTICS_EVENTS.has("tip_cad.failed")).toBe(true);
    expect(ALLOWED_ANALYTICS_EVENTS.has("tip_cad.skipped")).toBe(true);
    expect(ALLOWED_ANALYTICS_EVENTS.has("doud.intro")).toBe(true);
    expect(ALLOWED_ANALYTICS_EVENTS.has("doud.mark_wrong")).toBe(true);
  });

  test("normalizeCommandName drops placeholders", () => {
    expect(normalizeCommandName("  Extrude  ")).toBe("Extrude");
    expect(normalizeCommandName("unknown")).toBeNull();
    expect(normalizeCommandName("rhino_action")).toBeNull();
    expect(normalizeCommandName("")).toBeNull();
    expect(normalizeCommandName(12)).toBeNull();
  });
});
