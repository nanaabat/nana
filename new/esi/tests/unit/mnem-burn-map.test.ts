import { describe, expect, it } from "vitest";
import {
  echoMomentDedupeKey,
  isBillableEchoMoment,
  planMnemBurnFromAnalyticsEvent,
} from "@/lib/billing/mnem-burn-map";

describe("Mnem burn mapping", () => {
  it("meters every submitted OOO record once", () => {
    expect(
      planMnemBurnFromAnalyticsEvent("record.submitted", {
        record_id: "rec-extrude-1",
      }),
    ).toMatchObject({
      channel: "echo",
      kind: "materialize",
      mnems: 1,
      dedupeKey: echoMomentDedupeKey("rec-extrude-1"),
    });
  });

  it("does not meter genesis or scrub", () => {
    expect(isBillableEchoMoment({ clientEventId: "genesis-vault" })).toBe(false);
    expect(
      isBillableEchoMoment({ clientEventId: "rec-1", eventKind: "replay_marker" }),
    ).toBe(false);
    expect(planMnemBurnFromAnalyticsEvent("echo.compare.on")).toBeNull();
  });

  it("keeps Land and Orwrd on their model channels", () => {
    expect(planMnemBurnFromAnalyticsEvent("land.completed")).toMatchObject({
      channel: "echo",
      mnems: 1,
    });
    expect(planMnemBurnFromAnalyticsEvent("orwd.suggest")).toMatchObject({
      channel: "orwd",
      kind: "suggest",
      mnems: 1,
    });
  });
});
