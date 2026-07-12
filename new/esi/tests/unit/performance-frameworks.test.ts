import { describe, expect, it } from "vitest";
import {
  deriveTesterBand,
  discountForBand,
  TESTER_DISCOUNT_LADDER,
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

  it("exposes a monotonic discount ladder", () => {
    const pcts = TESTER_DISCOUNT_LADDER.map((t) => t.discountPercent);
    expect(pcts).toEqual([0, 5, 15, 25]);
    expect(discountForBand("strong").discountPercent).toBe(15);
  });
});
