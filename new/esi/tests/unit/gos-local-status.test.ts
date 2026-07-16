import { describe, expect, it, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const localStore = require("../../packages/gos-cli/lib/local-store.js");
const { computeGosStatus } = require("../../packages/gos-cli/lib/status.js");

describe("GOS local .gos history + cheap status", () => {
  let tmp: string;

  beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), "gos-status-"));
    localStore.ensureGosLayout(tmp);
    fs.writeFileSync(
      path.join(tmp, ".gos", "config.json"),
      JSON.stringify({ vault_id: "v1", schema_version: 2 }),
      "utf8"
    );
  });

  afterEach(() => {
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it("records working fingerprint and reports clean without hashing", () => {
    const sheet = path.join(tmp, "tower.3dm");
    fs.writeFileSync(sheet, "cad-bytes-v1");
    const moment = {
      id: "11111111-1111-1111-1111-111111111111",
      sheet_key: "tower.3dm",
      lane_key: "main",
      label: "v1",
      created_at: new Date().toISOString(),
      manifest: { file_blob_hash: "a".repeat(64), total_size: 11 },
    };
    localStore.recordWorkingSheet(
      {
        sheetKey: "tower.3dm",
        absPath: sheet,
        moment,
        fileBlobHash: "a".repeat(64),
      },
      tmp
    );

    const status = computeGosStatus({ cwd: tmp });
    expect(status.cheap).toBe(true);
    expect(status.summary.clean).toBe(1);
    expect(status.summary.dirty).toBe(0);
    expect(localStore.readRef("tower.3dm", "main", tmp)).toBe(moment.id);
  });

  it("marks dirty when size changes without needing --verify", () => {
    const sheet = path.join(tmp, "tower.3dm");
    fs.writeFileSync(sheet, "cad-bytes-v1");
    localStore.recordWorkingSheet(
      {
        sheetKey: "tower.3dm",
        absPath: sheet,
        moment: {
          id: "22222222-2222-2222-2222-222222222222",
          sheet_key: "tower.3dm",
          lane_key: "main",
          manifest: { file_blob_hash: "b".repeat(64) },
        },
        fileBlobHash: "b".repeat(64),
      },
      tmp
    );
    fs.writeFileSync(sheet, "cad-bytes-v1-CHANGED");

    const status = computeGosStatus({ cwd: tmp });
    expect(status.summary.dirty).toBe(1);
    expect(status.dirty[0].reason).toBe("size_changed");
  });

  it("lists untracked only when requested", () => {
    fs.writeFileSync(path.join(tmp, "extra.dwg"), "x");
    const base = computeGosStatus({ cwd: tmp });
    expect(base.summary.untracked).toBe(0);
    const withU = computeGosStatus({ cwd: tmp, untracked: true });
    expect(withU.summary.untracked).toBeGreaterThanOrEqual(1);
  });
});
