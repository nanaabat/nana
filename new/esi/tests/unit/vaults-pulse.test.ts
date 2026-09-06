import { describe, expect, it } from "vitest";
import { buildVaultsPulseFromProjects } from "@/lib/projects/vaults-pulse";

describe("buildVaultsPulseFromProjects", () => {
  it("builds a year heatmap and cumulative records line", () => {
    const now = new Date(Date.UTC(2026, 8, 6));
    const pulse = buildVaultsPulseFromProjects(
      [
        {
          created_at: "2026-03-10T12:00:00.000Z",
          updated_at: "2026-03-10T12:00:00.000Z",
          last_state_at: "2026-03-10T12:00:00.000Z",
          state_count: 4,
        },
        {
          created_at: "2026-08-01T12:00:00.000Z",
          updated_at: "2026-08-20T12:00:00.000Z",
          last_state_at: "2026-08-20T12:00:00.000Z",
          state_count: 12,
        },
      ],
      now,
    );

    expect(pulse.year).toBe(2026);
    expect(pulse.contributions).toBeGreaterThan(0);
    expect(pulse.heatmap).toHaveLength(53);
    expect(pulse.heatmap[0]).toHaveLength(7);
    expect(pulse.totalRecords).toBe(16);
    expect(pulse.recordSeries).toHaveLength(12);
    expect(pulse.recordSeries[0]?.label).toBe("Jan");
    expect(pulse.recordSeries[pulse.recordSeries.length - 1]?.label).toBe("Today");
    expect(pulse.recordSeries[pulse.recordSeries.length - 1]?.value).toBe(16);
  });
});
