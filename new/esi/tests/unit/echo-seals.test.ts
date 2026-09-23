import { describe, expect, it } from "vitest";
import {
  deriveSealsFromMoments,
  isSealMoment,
  mergeMomentsByRecordId,
  momentsInSealSpan,
  momentsUnderSeal,
  resolveSpanFromMoments,
  sealActions,
  sealNameFromMoment,
} from "@/lib/ooo/echo-seals";
import type { OooMoment } from "@/types/ooo-moment";
import type { EchoSeal } from "@/types/ooo-echo-seal";

function m(
  partial: Partial<OooMoment> & Pick<OooMoment, "record_id" | "recorded_at">
): OooMoment {
  return {
    id: partial.id ?? partial.record_id,
    vault_id: partial.vault_id ?? "v1",
    record_id: partial.record_id,
    timeline_id: partial.timeline_id ?? "tl_main",
    label: partial.label ?? null,
    actor: partial.actor ?? null,
    command: partial.command ?? null,
    branch_label: partial.branch_label ?? null,
    recorded_at: partial.recorded_at,
  };
}

function seal(partial: Partial<EchoSeal> & Pick<EchoSeal, "tip_record_id">): EchoSeal {
  return {
    id: partial.id ?? "s1",
    vault_id: partial.vault_id ?? "v1",
    tip_record_id: partial.tip_record_id,
    timeline_id: partial.timeline_id ?? "tl_main",
    sheet_id: partial.sheet_id ?? "massing.3dm",
    sheet_path: partial.sheet_path ?? null,
    name: partial.name ?? "Tip",
    kind: partial.kind ?? "manual",
    promise: partial.promise ?? "named_tip",
    span_from_record_id: partial.span_from_record_id ?? null,
    span_to_record_id: partial.span_to_record_id ?? partial.tip_record_id,
    pin_requested: true,
    pin_status: partial.pin_status ?? "core_pinned",
    core_marker_id: null,
    note: null,
    actor: null,
    owner_id: null,
    dismissed_at: null,
    promoted_from_kind: null,
    sealed_at: partial.sealed_at ?? "2026-01-05T00:00:00Z",
    updated_at: partial.updated_at ?? "2026-01-05T00:00:00Z",
  };
}

describe("echo-seals", () => {
  it("detects seal moments", () => {
    expect(isSealMoment({ command: "OooSeal", label: null })).toBe(true);
    expect(isSealMoment({ command: null, label: "[seal] Design freeze" })).toBe(true);
    expect(isSealMoment({ command: "OooLand", label: "Moved" })).toBe(false);
  });

  it("parses seal names", () => {
    expect(sealNameFromMoment({ label: "[seal] Tip A", command: "OooSeal" })).toBe("Tip A");
  });

  it("lists seals newest first", () => {
    const seals = deriveSealsFromMoments([
      m({ record_id: "r1", recorded_at: "2026-01-01T00:00:00Z", command: "OooSeal", label: "[seal] One" }),
      m({ record_id: "r2", recorded_at: "2026-01-02T00:00:00Z", command: "Capture", label: "edit" }),
      m({ record_id: "r3", recorded_at: "2026-01-03T00:00:00Z", command: "OooSeal", label: "[seal] Two" }),
    ]);
    expect(seals.map((s) => s.name)).toEqual(["Two", "One"]);
  });

  it("resolves explicit span between seals", () => {
    const moments = [
      m({ record_id: "a", recorded_at: "2026-01-01T00:00:00Z", command: "Capture", label: "start" }),
      m({ record_id: "b", recorded_at: "2026-01-02T00:00:00Z", command: "OooSeal", label: "[seal] First" }),
      m({ record_id: "c", recorded_at: "2026-01-03T00:00:00Z", command: "Capture", label: "nudge" }),
      m({ record_id: "d", recorded_at: "2026-01-04T00:00:00Z", command: "Capture", label: "more" }),
      m({ record_id: "e", recorded_at: "2026-01-05T00:00:00Z", command: "OooSeal", label: "[seal] Second" }),
    ];
    const span = resolveSpanFromMoments(moments, "e", "tl_main");
    expect(span).toEqual({ from_record_id: "b", to_record_id: "e" });
    const under = momentsInSealSpan(
      moments,
      seal({
        tip_record_id: "e",
        span_from_record_id: "b",
        span_to_record_id: "e",
      })
    );
    expect(under.map((x) => x.record_id)).toEqual(["c", "d", "e"]);
  });

  it("momentsUnderSeal stays compatible", () => {
    const moments = [
      m({ record_id: "b", recorded_at: "2026-01-02T00:00:00Z", command: "OooSeal", label: "[seal] First" }),
      m({ record_id: "c", recorded_at: "2026-01-03T00:00:00Z", command: "Capture", label: "nudge" }),
      m({ record_id: "e", recorded_at: "2026-01-05T00:00:00Z", command: "OooSeal", label: "[seal] Second" }),
    ];
    const under = momentsUnderSeal(moments, "e");
    expect(under.seal?.name).toBe("Second");
    expect(under.moments.map((x) => x.record_id)).toEqual(["c", "e"]);
  });

  it("merges chronicle events under a Seal tip without dropping leading moments", () => {
    const table = [
      m({ record_id: "tip", recorded_at: "2026-01-04T00:00:00Z", command: "OooSeal", label: "[seal] Tip" }),
    ];
    const events = [
      m({ record_id: "a", recorded_at: "2026-01-01T00:00:00Z", command: "Rectangle", label: "Rectangle" }),
      m({ record_id: "b", recorded_at: "2026-01-02T00:00:00Z", command: "ExtrudeCrv", label: "Extrude" }),
      m({ record_id: "tip", recorded_at: "2026-01-04T00:00:00Z", command: "OooSeal", label: "[seal] Tip" }),
    ];
    const merged = mergeMomentsByRecordId(table, events);
    const under = momentsInSealSpan(merged, seal({ tip_record_id: "tip" }));
    expect(under.map((x) => x.record_id)).toEqual(["a", "b", "tip"]);
  });

  it("builds seal action ports", () => {
    const actions = sealActions({
      seal: seal({ tip_record_id: "e", id: "uuid-1", vault_id: "proj_x" }),
      projectUrl: "https://tryesi.com/projects/p1",
      appOrigin: "https://tryesi.com",
    });
    expect(actions.seal_url).toContain("seal_id=uuid-1");
    expect(actions.mist_boundary).toMatch(/Mist Checkpoint/);
  });
});
