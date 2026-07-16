import { describe, expect, it } from "vitest";
import {
  assertGosZipOursIsTip,
  assertGosZipSameSheet,
  attachZipToHostPayload,
  buildGosZipRecord,
  parseGosZipOp,
  parseGosZipOps,
} from "@/lib/gos/zip";
import { buildGosSheetManifest } from "@/lib/gos/moment-store";
import type { GosMoment } from "@/lib/gos/types";

const hash = "a".repeat(64);
const vault = "11111111-1111-1111-1111-111111111111";

function moment(partial: Partial<GosMoment> & Pick<GosMoment, "id" | "sheet_key">): GosMoment {
  return {
    vault_id: vault,
    created_by: "u",
    parent_moment_id: null,
    label: "t",
    lane_key: "main",
    mode: "sheet_file",
    manifest: {
      schema: "gos_sheet_manifest_v1",
      sheet_key: partial.sheet_key,
      original_filename: partial.sheet_key,
      ext: ".3dm",
      total_size: 1,
      chunk_size: null,
      hash_algo: "sha256",
      file_blob_hash: hash,
      chunks: [{ index: 0, blob_hash: hash, byte_size: 1, kind: "sheet_whole" }],
    },
    created_at: "2026-07-16T00:00:00.000Z",
    ...partial,
  };
}

describe("GOS Zip same-sheet law", () => {
  it("allows Zip on matching sheet_key", () => {
    const ours = moment({ id: "o1", sheet_key: "tower.3dm" });
    const theirs = moment({ id: "t1", sheet_key: "tower.3dm", lane_key: "concurrent-x" });
    expect(assertGosZipSameSheet({ ours, theirs, vaultId: vault }).sheet_key).toBe("tower.3dm");
  });

  it("rejects cross-sheet Zip", () => {
    const ours = moment({ id: "o1", sheet_key: "tower.3dm" });
    const theirs = moment({ id: "t1", sheet_key: "site.dwg" });
    expect(() => assertGosZipSameSheet({ ours, theirs, vaultId: vault })).toThrow(/same sheet/i);
  });

  it("rejects sheet_key mismatch vs body", () => {
    const ours = moment({ id: "o1", sheet_key: "tower.3dm" });
    const theirs = moment({ id: "t1", sheet_key: "tower.3dm" });
    expect(() =>
      assertGosZipSameSheet({ ours, theirs, vaultId: vault, sheetKey: "other.3dm" })
    ).toThrow(/does not match/);
  });
});

describe("GOS Zip tip gate", () => {
  it("requires ours to be into tip", () => {
    const tip = moment({ id: "tip-1", sheet_key: "tower.3dm" });
    expect(() =>
      assertGosZipOursIsTip({ oursMomentId: "stale", intoTip: tip, intoLaneKey: "main" })
    ).toThrow(/not the current into-lane tip/);
    expect(() =>
      assertGosZipOursIsTip({ oursMomentId: "tip-1", intoTip: tip, intoLaneKey: "main" })
    ).not.toThrow();
  });
});

describe("GOS Zip ops + record", () => {
  it("parses transfer_in_place and boolean ops", () => {
    const ops = parseGosZipOps([
      { op: "transfer_in_place", object_id: "A", remove_source: true },
      { op: "boolean_union", a: "A", b: "B" },
      { op: "join", object_ids: ["C", "D"] },
    ]);
    expect(ops).toHaveLength(3);
    expect(ops[0].remove_source).toBe(true);
  });

  it("rejects unknown op and missing fields", () => {
    expect(() => parseGosZipOp({ op: "magic_fuse" })).toThrow(/unsupported/);
    expect(() => parseGosZipOp({ op: "keep_theirs" })).toThrow(/object_id/);
  });

  it("builds zip record with distinct lanes", () => {
    const z = buildGosZipRecord({
      sheet_key: "tower.3dm",
      ours_moment_id: "o1",
      theirs_moment_id: "t1",
      from_lane_key: "concurrent-ab",
      into_lane_key: "main",
      host_tool: "Rhino",
      ops: [{ op: "keep_theirs", object_id: "X" }],
    });
    expect(z.schema).toBe("gos_zip_v1");
    expect(z.host_tool).toBe("rhino");
    expect(z.from_lane_key).toBe("concurrent-ab");
  });

  it("attaches zip into host_payload and sheet manifest", () => {
    const z = buildGosZipRecord({
      sheet_key: "tower.3dm",
      ours_moment_id: "o1",
      theirs_moment_id: "t1",
      from_lane_key: "study",
      ops: [{ op: "keep_ours", object_id: "X" }],
    });
    const payload = attachZipToHostPayload({ entities: [] }, z);
    expect(payload.zip).toEqual(z);
    expect((payload.entities as unknown[]).length).toBe(0);

    const m = buildGosSheetManifest({
      sheet_key: "tower.3dm",
      original_filename: "tower.3dm",
      total_size: 1,
      chunk_size: null,
      file_blob_hash: hash,
      chunks: [{ index: 0, blob_hash: hash, byte_size: 1, kind: "sheet_whole" }],
      zip: z,
    });
    expect(m.zip?.schema).toBe("gos_zip_v1");
  });
});
