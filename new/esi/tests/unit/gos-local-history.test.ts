import { describe, expect, it, beforeEach, afterEach } from "vitest";
import {
  mkdtempSync,
  writeFileSync,
  utimesSync,
  rmSync,
  existsSync,
  readFileSync,
  statSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";

const require = createRequire(__filename);
const local = require("../../packages/gos-cli/lib/local-history.js") as {
  initLocalVault: (opts: { vaultId: string; webOrigin?: string | null; cwd?: string }) => unknown;
  recordLocalMoment: (
    moment: Record<string, unknown>,
    opts?: Record<string, unknown>
  ) => unknown;
  computeStatus: (opts?: Record<string, unknown>) => {
    cheap: boolean;
    summary: { clean: number; modified: number; untracked: number; missing: number };
    sheets: Array<{ sheet_key: string; status: string; reason?: string }>;
  };
  classifyWorktreeEntry: (
    entry: { sheetKey: string; absPath: string; indexed: Record<string, unknown> | null },
    opts?: { verifyHash?: boolean }
  ) => { status: string; reason?: string; refreshed_index?: boolean } | null;
  STATUS_CLEAN: string;
  STATUS_MODIFIED: string;
  STATUS_UNTRACKED: string;
  shouldSkipRel: (rel: string) => boolean;
};

describe("GOS local history (.gos owns history; status is cheap)", () => {
  let cwd: string;

  beforeEach(() => {
    cwd = mkdtempSync(join(tmpdir(), "gos-local-"));
  });

  afterEach(() => {
    rmSync(cwd, { recursive: true, force: true });
  });

  it("skips .gos and .git from walks", () => {
    expect(local.shouldSkipRel(".gos/config.json")).toBe(true);
    expect(local.shouldSkipRel(".git/objects")).toBe(true);
    expect(local.shouldSkipRel("tower.3dm")).toBe(false);
  });

  it("marks clean via size+mtime without hashing", () => {
    local.initLocalVault({ vaultId: "vault-1", cwd });
    const file = join(cwd, "tower.3dm");
    writeFileSync(file, "cad-bytes-v1");
    const st = { size: 11, mtimeMs: Date.now() };
    // recordLocalMoment will stat the file
    local.recordLocalMoment(
      {
        id: "m1",
        vault_id: "vault-1",
        sheet_key: "tower.3dm",
        lane_key: "main",
        label: "v1",
        mode: "sheet_file",
        manifest: {
          schema: "gos_sheet_manifest_v1",
          sheet_key: "tower.3dm",
          file_blob_hash: "a".repeat(64),
          total_size: 11,
        },
        created_at: new Date().toISOString(),
      },
      { cwd, workPath: file, relPath: "tower.3dm", fileBlobHash: "a".repeat(64) }
    );

    const report = local.computeStatus({ cwd, laneKey: "main", verifyHash: false });
    expect(report.cheap).toBe(true);
    expect(report.summary.clean).toBeGreaterThanOrEqual(1);
    expect(report.sheets.find((s) => s.sheet_key === "tower.3dm")?.status).toBe(
      local.STATUS_CLEAN
    );
    void st;
  });

  it("marks modified when size changes (still cheap)", () => {
    local.initLocalVault({ vaultId: "vault-1", cwd });
    const file = join(cwd, "tower.3dm");
    writeFileSync(file, "cad-bytes-v1");
    local.recordLocalMoment(
      {
        id: "m1",
        vault_id: "vault-1",
        sheet_key: "tower.3dm",
        lane_key: "main",
        label: "v1",
        mode: "sheet_file",
        manifest: {
          schema: "gos_sheet_manifest_v1",
          sheet_key: "tower.3dm",
          file_blob_hash: "a".repeat(64),
          total_size: 11,
        },
        created_at: new Date().toISOString(),
      },
      { cwd, workPath: file, relPath: "tower.3dm", fileBlobHash: "a".repeat(64) }
    );

    writeFileSync(file, "cad-bytes-v2-longer");
    const report = local.computeStatus({ cwd, laneKey: "main", verifyHash: false });
    const row = report.sheets.find((s) => s.sheet_key === "tower.3dm");
    expect(row?.status).toBe(local.STATUS_MODIFIED);
    expect(row?.reason).toBe("size_changed");
    expect(report.cheap).toBe(true);
  });

  it("detects mtime-only change as modified without hash", () => {
    const file = join(cwd, "a.bin");
    writeFileSync(file, "same");
    const now = Date.now() / 1000;
    utimesSync(file, now - 100, now - 100);
    // Use the filesystem's actual mtime (Windows resolution can differ from requested).
    const indexedMtime = Math.floor(statSync(file).mtimeMs);
    const row = local.classifyWorktreeEntry(
      {
        sheetKey: "a.bin",
        absPath: file,
        indexed: {
          tip_moment_id: "m1",
          tip_file_blob_hash: "b".repeat(64),
          size: 4,
          mtime_ms: indexedMtime,
        },
      },
      { verifyHash: false }
    );
    // bump mtime clearly past FS granularity
    utimesSync(file, now + 10, now + 10);
    const dirty = local.classifyWorktreeEntry(
      {
        sheetKey: "a.bin",
        absPath: file,
        indexed: {
          tip_moment_id: "m1",
          tip_file_blob_hash: "b".repeat(64),
          size: 4,
          mtime_ms: indexedMtime,
        },
      },
      { verifyHash: false }
    );
    expect(row?.status).toBe(local.STATUS_CLEAN);
    expect(dirty?.status).toBe(local.STATUS_MODIFIED);
    expect(dirty?.reason).toBe("mtime_changed");
  });

  it("persists tip refs and moments under .gos", () => {
    local.initLocalVault({ vaultId: "vault-1", cwd });
    local.recordLocalMoment(
      {
        id: "m99",
        vault_id: "vault-1",
        sheet_key: "site.dwg",
        lane_key: "main",
        label: "site",
        mode: "sheet_file",
        manifest: {
          schema: "gos_sheet_manifest_v1",
          sheet_key: "site.dwg",
          file_blob_hash: "c".repeat(64),
          total_size: 1,
        },
        created_at: new Date().toISOString(),
      },
      { cwd }
    );
    const tipPath = join(cwd, ".gos", "refs", "tips", "main");
    expect(existsSync(tipPath)).toBe(true);
    const momentFile = join(cwd, ".gos", "moments", "m99.json");
    expect(existsSync(momentFile)).toBe(true);
    const body = JSON.parse(readFileSync(momentFile, "utf8")) as { schema: string };
    expect(body.schema).toBe("gos_local_moment_v1");
  });

  it("lists untracked files in the working tree", () => {
    local.initLocalVault({ vaultId: "vault-1", cwd });
    writeFileSync(join(cwd, "loose.rvt"), "x");
    const report = local.computeStatus({ cwd });
    expect(report.sheets.some((s) => s.sheet_key === "loose.rvt" && s.status === local.STATUS_UNTRACKED)).toBe(
      true
    );
  });
});
