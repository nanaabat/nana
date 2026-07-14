import { describe, expect, it } from "vitest";
import { filterRowsByCutoff, resolveForkCutoff } from "@/lib/db/fork-copy";

describe("resolveForkCutoff", () => {
  const states = [
    { id: "s1", created_at: "2024-01-01T00:00:00.000Z" },
    { id: "s2", created_at: "2024-01-02T00:00:00.000Z" },
    { id: "s3", created_at: "2024-01-03T00:00:00.000Z" },
  ];
  const events = [
    { id: "e1", happened_at: "2024-01-01T12:00:00.000Z", client_event_id: "rec_a" },
    { id: "e2", happened_at: "2024-01-02T12:00:00.000Z", client_event_id: "rec_b" },
    { id: "e3", happened_at: "2024-01-03T12:00:00.000Z", client_event_id: "rec_c" },
  ];

  it("includes all history for head scope with no point", () => {
    const r = resolveForkCutoff({
      copyScope: "head",
      states,
      events,
    });
    expect(r.includeAll).toBe(true);
    expect(r.cutoffIso).toBeNull();
  });

  it("cuts at at_state_id for to_point", () => {
    const r = resolveForkCutoff({
      copyScope: "to_point",
      atStateId: "s2",
      states,
      events,
    });
    expect(r.includeAll).toBe(false);
    expect(r.cutoffIso).toBe("2024-01-02T00:00:00.000Z");
  });

  it("cuts at at_event_id (uuid or client_event_id)", () => {
    const byId = resolveForkCutoff({
      copyScope: "to_point",
      atEventId: "e2",
      states,
      events,
    });
    expect(byId.cutoffIso).toBe("2024-01-02T12:00:00.000Z");

    const byClient = resolveForkCutoff({
      copyScope: "to_point",
      atEventId: "rec_b",
      states,
      events,
    });
    expect(byClient.cutoffIso).toBe("2024-01-02T12:00:00.000Z");
  });

  it("falls back to full history when point is missing", () => {
    const r = resolveForkCutoff({
      copyScope: "to_point",
      atEventId: "missing",
      states,
      events,
    });
    expect(r.includeAll).toBe(true);
  });
});

describe("filterRowsByCutoff", () => {
  it("keeps rows at or before cutoff", () => {
    const rows = [
      { happened_at: "2024-01-01T00:00:00.000Z" },
      { happened_at: "2024-01-02T00:00:00.000Z" },
      { happened_at: "2024-01-03T00:00:00.000Z" },
    ];
    const filtered = filterRowsByCutoff(rows, "2024-01-02T00:00:00.000Z", false, "happened_at");
    expect(filtered).toHaveLength(2);
  });

  it("returns all when includeAll", () => {
    const rows = [{ created_at: "a" }, { created_at: "b" }];
    expect(filterRowsByCutoff(rows, "a", true, "created_at")).toHaveLength(2);
  });
});
