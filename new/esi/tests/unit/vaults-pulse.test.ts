import { describe, expect, it } from "vitest";
import {
  buildVaultsPulseFromProjects,
  formatVaultsPulseHover,
  vaultsPulseYearOptions,
  type VaultsPulseCell,
} from "@/lib/projects/vaults-pulse";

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
          seal_count: 4, seal_days: [{ date: "2026-03-10", count: 4 }],
        },
        {
          created_at: "2026-08-01T12:00:00.000Z",
          updated_at: "2026-08-20T12:00:00.000Z",
          last_state_at: "2026-08-20T12:00:00.000Z",
          state_count: 12,
          seal_count: 12, seal_days: [{ date: "2026-08-20", count: 12 }],
        },
      ],
      now,
    );

    expect(pulse.year).toBe(2026);
    expect(pulse.contributions).toBeGreaterThan(0);
    expect(pulse.heatmap).toHaveLength(53);
    expect(pulse.heatmap[0]).toHaveLength(7);
    expect(pulse.cells).toHaveLength(53);
    expect(pulse.cells[0]).toHaveLength(7);
    expect(pulse.totalRecords).toBe(16);
    expect(pulse.recordSeries).toHaveLength(12);
    expect(pulse.recordSeries[0]?.label).toBe("Jan");
    expect(pulse.recordSeries[pulse.recordSeries.length - 1]?.label).toBe("Today");
    expect(pulse.recordSeries[pulse.recordSeries.length - 1]?.value).toBe(16);
  });

  it("respects year override and exposes hoverable cell dates", () => {
    const now = new Date(Date.UTC(2027, 2, 1));
    const projects = [
      {
        created_at: "2026-06-15T12:00:00.000Z",
        updated_at: "2026-06-15T12:00:00.000Z",
        last_state_at: "2026-06-15T12:00:00.000Z",
        state_count: 3,
          seal_count: 3, seal_days: [{ date: "2026-06-15", count: 3 }],
      },
      {
        created_at: "2027-01-04T12:00:00.000Z",
        updated_at: "2027-01-04T12:00:00.000Z",
        last_state_at: "2027-01-04T12:00:00.000Z",
        state_count: 5,
          seal_count: 5, seal_days: [{ date: "2027-01-04", count: 5 }],
      },
    ];

    const y2026 = buildVaultsPulseFromProjects(projects, now, 2026);
    expect(y2026.year).toBe(2026);
    expect(y2026.contributions).toBeGreaterThan(0);
    const hit = y2026.cells.flat().find((c) => c.date === "2026-06-15");
    expect(hit).toBeTruthy();
    expect(hit?.count).toBeGreaterThan(0);
    expect(hit?.level).toBeGreaterThan(0);
    expect(hit?.inYear).toBe(true);

    const y2027 = buildVaultsPulseFromProjects(projects, now, 2027);
    expect(y2027.year).toBe(2027);
    expect(y2027.cells.flat().find((c) => c.date === "2026-06-15")?.count ?? 0).toBe(0);
    expect(y2027.cells.flat().find((c) => c.date === "2027-01-04")?.count).toBeGreaterThan(0);
  });
});

describe("formatVaultsPulseHover", () => {
  it("explains empty and active days", () => {
    const empty: VaultsPulseCell = {
      date: "2026-09-06",
      count: 0,
      level: 0,
      inYear: true,
    };
    const active: VaultsPulseCell = {
      date: "2026-09-06",
      count: 2,
      level: 2,
      inYear: true,
    };
    const pad: VaultsPulseCell = {
      date: "2025-12-29",
      count: 0,
      level: 0,
      inYear: false,
    };

    expect(formatVaultsPulseHover(empty)).toMatch(/no Seal activity/);
    expect(formatVaultsPulseHover(active)).toMatch(/2 Seal/);
    expect(formatVaultsPulseHover(pad)).toBe("Outside selected year");
  });
});

describe("vaultsPulseYearOptions", () => {
  it("includes launch year through now and project years", () => {
    const now = new Date(Date.UTC(2027, 5, 1));
    const years = vaultsPulseYearOptions(
      [{ last_state_at: "2026-01-02T00:00:00.000Z" }],
      now,
    );
    expect(years[0]).toBe(2027);
    expect(years).toContain(2026);
  });
});

