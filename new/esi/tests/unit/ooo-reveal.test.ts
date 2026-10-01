import { describe, expect, it } from "vitest";
import {
  OOO_REVEAL,
  OOO_SEQUENCE_END,
  OOO_TRACES,
  oooPhase,
  oooPoseAt,
  oooRamp,
} from "@/lib/landing/ooo-reveal";

describe("OOO reveal scroll math", () => {
  it("opens centered at full size and settles in the final slot", () => {
    expect(oooPoseAt(0)).toMatchObject({ m: 0, t: 0 });
    expect(oooPoseAt(0.2).m).toBe(0);
    expect(oooPoseAt(1)).toEqual({ m: 1, t: 1, spread: 0 });
  });

  it("only moves the mark toward its slot, never back", () => {
    let prev = -1;
    for (let q = 0; q <= 1; q += 0.01) {
      const { m } = oooPoseAt(q);
      expect(m).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = m;
    }
  });

  it("reveals OOO alone, then each line, then Learn about OOO, in order", () => {
    expect(oooRamp(0.25, ...OOO_REVEAL.memory)).toBe(0);
    expect(OOO_REVEAL.memory[1]).toBeLessThanOrEqual(OOO_REVEAL.became[0]);
    expect(OOO_REVEAL.became[1]).toBeLessThanOrEqual(OOO_REVEAL.learn[0]);
    expect(oooRamp(1, ...OOO_REVEAL.learn)).toBe(1);
  });

  it("holds the settled sequence before the traces resolve", () => {
    expect(oooPhase(OOO_SEQUENCE_END)).toEqual({ q: 1, r: 0 });
    expect(oooPhase(1)).toEqual({ q: 1, r: 1 });
    expect(oooPhase(-0.5)).toEqual({ q: 0, r: 0 });
  });

  it("leaves every trace before the final composition", () => {
    for (const trace of OOO_TRACES) {
      expect(trace.at + 0.14).toBeLessThan(OOO_REVEAL.learn[1]);
    }
  });
});
