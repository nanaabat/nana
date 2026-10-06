import { describe, expect, it } from "vitest";
import {
  assertGeometryRoom,
  assertStorageRoom,
  geometryInvoiceLine,
  isCiphertext,
  memoryEventDraft,
  meteredStorageBytes,
  seatPool,
  storageInvoiceLine,
  shapeCopyAllowed,
  trainingSampleAllowed,
} from "@/lib/teams/seat-allowance";
import { shapeViews } from "@/lib/teams/shape-views";

describe("seat allowance", () => {
  it("includes storage and geometry with each paid seat", () => {
    const pool = seatPool(6);
    expect(pool.storageBytes).toBe(6 * 50 * 1024 * 1024 * 1024);
    expect(pool.geometryBuilds).toBe(6 * 500);
  });

  it("does not bill overage when the person has no paid seat", () => {
    const gib = 1024 * 1024 * 1024;
    expect(assertStorageRoom({ seats: 0, usedBytes: 50 * gib, addingBytes: gib }).ok).toBe(true);
    expect(storageInvoiceLine({ seats: 0, usedBytes: 50 * gib, addingBytes: gib })).toEqual({
      extraBytes: 0,
      cents: 0,
    });
    expect(assertGeometryRoom({ seats: 0, usedBuilds: 500 }).ok).toBe(true);
    expect(geometryInvoiceLine({ seats: 0, usedBuilds: 500 })).toEqual({
      extraBuilds: 0,
      cents: 0,
    });
    expect(seatPool(0)).toEqual({ storageBytes: 0, geometryBuilds: 0 });
  });

  it("bills storage and geometry past the included pool", () => {
    const gib = 1024 * 1024 * 1024;
    expect(assertStorageRoom({ seats: 1, usedBytes: 50 * gib, addingBytes: 1 }).ok).toBe(false);
    expect(storageInvoiceLine({ seats: 1, usedBytes: 50 * gib, addingBytes: gib }).cents).toBe(20);
    expect(storageInvoiceLine({ seats: 1, usedBytes: 10, addingBytes: 10 }).cents).toBe(0);
    expect(assertGeometryRoom({ seats: 1, usedBuilds: 500 }).ok).toBe(false);
    expect(geometryInvoiceLine({ seats: 1, usedBuilds: 500 }).cents).toBe(10);
    expect(geometryInvoiceLine({ seats: 1, usedBuilds: 3 }).cents).toBe(0);
  });

  it("counts files already in team vaults once", () => {
    const used = meteredStorageBytes({
      vaults: [{ id: "vault-1", bytes: 80 }],
      memory: [
        { surface: "vault", projectId: "vault-1", byteSize: 80 },
        { surface: "vault", projectId: "loose", byteSize: 20 },
        { surface: "ii1", projectId: null, byteSize: 4 },
      ],
    });
    expect(used).toBe(104);
  });

  it("learns the action and refuses encrypted Line text", () => {
    expect(isCiphertext("e2e:v1:abc")).toBe(true);
    expect(isCiphertext("enc:v1:abc")).toBe(true);
    expect(memoryEventDraft({ surface: "line", action: "post", note: "e2e:v1:secret" }).ok).toBe(false);
    expect(memoryEventDraft({ surface: "doud", action: "enc:v1:build" }).ok).toBe(false);
    expect(memoryEventDraft({ surface: "office_hours", action: "open", projectId: "p1" }).ok).toBe(true);
    const vault = memoryEventDraft({ surface: "vault", action: "push", projectId: "p1", byteSize: 12 });
    expect(vault.ok && vault.event.action).toBe("push");
    const ii1 = memoryEventDraft({ surface: "ii1", action: "post" });
    expect(ii1.ok && ii1.event.surface).toBe("ii1");
  });

  it("copies a shape only after the person and, on a seat, the company say yes", () => {
    expect(shapeCopyAllowed({ personAllows: false, onOrgSeat: false, orgAllows: false }).ok).toBe(false);
    expect(shapeCopyAllowed({ personAllows: true, onOrgSeat: false, orgAllows: false }).ok).toBe(true);
    expect(shapeCopyAllowed({ personAllows: true, onOrgSeat: true, orgAllows: false }).ok).toBe(false);
    expect(shapeCopyAllowed({ personAllows: true, onOrgSeat: true, orgAllows: true }).ok).toBe(true);
  });

  it("flattens a shape to top, front, and side after centering it", () => {
    const views = shapeViews([
      [2, 0, 0],
      [0, 2, 0],
      [0, 0, 2],
    ]);
    expect(views.normalized).toHaveLength(3);
    expect(Math.max(...views.normalized.flat().map((value) => Math.abs(value)))).toBeCloseTo(1);
    expect(views.top[0]).toHaveLength(2);
    expect(views.front[0]).toHaveLength(2);
    expect(views.side[0]).toHaveLength(2);
  });

  it("trains only with consent and the ingest flag", () => {
    expect(trainingSampleAllowed({ consent: false, ingestEnabled: true }).ok).toBe(false);
    expect(trainingSampleAllowed({ consent: true, ingestEnabled: false }).ok).toBe(false);
    expect(trainingSampleAllowed({ consent: true, ingestEnabled: true, note: "enc:v1:x" }).ok).toBe(false);
    expect(trainingSampleAllowed({ consent: true, ingestEnabled: true }).ok).toBe(true);
  });
});
