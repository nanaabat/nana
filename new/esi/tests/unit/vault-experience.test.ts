import { describe, expect, it } from "vitest";
import { summarizeVaultSeals, vaultSealCount } from "@/lib/projects/vault-seals";
import { buildVaultsPulseFromProjects } from "@/lib/projects/vaults-pulse";
import { traceOverlayLayers, traceMediaUrl } from "@/lib/projects/vault-trace";

describe("Vault seals", () => {
  it("deduplicates mirrored tips and uses persisted seal dates across projects", () => {
    const a = summarizeVaultSeals([
      { id: "tip", createdAt: "2026-03-01T23:00:00Z" },
      { id: "tip", createdAt: "2026-03-02T00:00:00Z" },
      { id: "next", createdAt: "2026-03-01T23:30:00Z" },
    ]);
    const b = summarizeVaultSeals([{ id: "other", createdAt: "2026-05-01T00:00:00Z" }]);
    const projects = [{ ...a, state_count: 99, updated_at: "2026-09-10" }, b];
    expect(vaultSealCount(projects[0])).toBe(2);
    const pulse = buildVaultsPulseFromProjects(projects, new Date("2026-09-16"));
    expect(pulse.totalRecords).toBe(3);
    expect(pulse.contributions).toBe(2);
    expect(pulse.cells.flat().find(c => c.date === "2026-03-01")?.count).toBe(2);
    expect(pulse.cells.flat().find(c => c.date === "2026-09-10")?.count).toBe(0);
    expect(pulse.recordSeries.at(-1)?.value).toBe(3);
  });
  it("does not invent seal days from vault creation or metadata edits", () => {
    const pulse = buildVaultsPulseFromProjects([{ created_at: "2026-03-01", updated_at: "2026-09-01", state_count: 7 }], new Date("2026-09-16"));
    expect(pulse.contributions).toBe(0);
    expect(pulse.recordSeries.every(p => p.value === 0)).toBe(true);
    expect(vaultSealCount({ seal_count: 0, state_count: 7 })).toBe(0);
  });
});
describe("Trace on Trace", () => {
  it("retains the original and every ancestor layer without duplicates", () => {
    const first = traceOverlayLayers({ overlay_url: "/first.png" });
    const second = traceOverlayLayers({ overlay_layers: first, overlay_url: "/second.png" });
    expect(traceOverlayLayers({ overlay_layers: [...second, "/first.png"], overlay_url: "/third.png" })).toEqual(["/first.png", "/second.png", "/third.png"]);
  });
  it("rejects invalid media and resolves durable stored media references", () => {
    expect(traceMediaUrl("javascript:alert(1)")).toBeNull();
    expect(traceMediaUrl("//other.example/x")).toBeNull();
    expect(traceOverlayLayers({ overlay_layers: [42, "data:image/png;bad", "/ok.png"] })).toEqual(["/ok.png"]);
    expect(traceMediaUrl("s3m:owner/vault-trace/ink.png")).toContain("/api/moments/media");
  });
});
