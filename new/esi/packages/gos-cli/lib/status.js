/**
 * Cheap gos status: size + mtime vs .gos/index/working.json (no hash by default).
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { readWorkingIndex, gosRoot } = require("./local-store");

function sha256File(filePath) {
  const hash = crypto.createHash("sha256");
  hash.update(fs.readFileSync(filePath));
  return hash.digest("hex");
}

function relFromCwd(absPath, cwd) {
  const rel = path.relative(cwd, absPath).replace(/\\/g, "/");
  return rel;
}

function shouldSkipScanName(name) {
  if (name === ".gos" || name === ".git" || name === ".ooo" || name === "node_modules") {
    return true;
  }
  if (name.startsWith(".")) return true;
  return false;
}

/** Walk working tree for untracked discovery (optional). */
function walkFiles(cwd, maxFiles = 5000) {
  const out = [];
  function walk(dir) {
    if (out.length >= maxFiles) return;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries) {
      if (out.length >= maxFiles) return;
      if (shouldSkipScanName(ent.name)) continue;
      const abs = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        walk(abs);
      } else if (ent.isFile()) {
        out.push(abs);
      }
    }
  }
  walk(cwd);
  return out;
}

/**
 * @param {{ cwd?: string, verify?: boolean, untracked?: boolean }} opts
 */
function computeGosStatus(opts = {}) {
  const cwd = path.resolve(opts.cwd || process.cwd());
  const verify = Boolean(opts.verify);
  const wantUntracked = Boolean(opts.untracked);
  const index = readWorkingIndex(cwd);
  const sheets = index.sheets || {};

  const clean = [];
  const dirty = [];
  const missing = [];
  const conflicted = []; // reserved (lane hints later)
  const verified_mismatch = [];

  for (const [sheetKey, entry] of Object.entries(sheets)) {
    const rel = entry.relpath || sheetKey;
    const abs = path.resolve(cwd, rel);
    if (!fs.existsSync(abs)) {
      missing.push({
        sheet_key: sheetKey,
        reason: "missing_on_disk",
        moment_id: entry.moment_id || null,
        lane_key: entry.lane_key || "main",
      });
      continue;
    }
    let st;
    try {
      st = fs.statSync(abs);
    } catch {
      missing.push({
        sheet_key: sheetKey,
        reason: "unreadable",
        moment_id: entry.moment_id || null,
      });
      continue;
    }
    const sizeMatch = Number(entry.size) === st.size;
    const mtimeMatch = Math.trunc(Number(entry.mtime_ms)) === Math.trunc(st.mtimeMs);
    const row = {
      sheet_key: sheetKey,
      size: st.size,
      mtime_ms: Math.trunc(st.mtimeMs),
      moment_id: entry.moment_id || null,
      lane_key: entry.lane_key || "main",
      file_blob_hash: entry.file_blob_hash || null,
    };

    if (sizeMatch && mtimeMatch) {
      if (verify && entry.file_blob_hash) {
        const got = sha256File(abs);
        if (got !== entry.file_blob_hash) {
          verified_mismatch.push({ ...row, got_hash: got, expected_hash: entry.file_blob_hash });
          continue;
        }
      }
      clean.push(row);
      continue;
    }

    const dirtyRow = {
      ...row,
      reason: !sizeMatch ? "size_changed" : "mtime_changed",
      indexed_size: entry.size,
      indexed_mtime_ms: entry.mtime_ms,
    };
    if (verify && entry.file_blob_hash) {
      const got = sha256File(abs);
      dirtyRow.got_hash = got;
      dirtyRow.hash_matches_index = got === entry.file_blob_hash;
    }
    dirty.push(dirtyRow);
  }

  const untracked = [];
  if (wantUntracked) {
    const known = new Set(Object.keys(sheets));
    for (const abs of walkFiles(cwd)) {
      const rel = relFromCwd(abs, cwd);
      if (!rel || rel.startsWith("..")) continue;
      if (known.has(rel)) continue;
      const st = fs.statSync(abs);
      untracked.push({
        sheet_key: rel,
        size: st.size,
        mtime_ms: Math.trunc(st.mtimeMs),
      });
    }
  }

  return {
    schema: "gos_status_v1",
    cwd,
    gos_root: gosRoot(cwd),
    cheap: !verify,
    verify,
    summary: {
      clean: clean.length,
      dirty: dirty.length,
      missing: missing.length,
      untracked: untracked.length,
      verified_mismatch: verified_mismatch.length,
    },
    clean,
    dirty,
    missing,
    untracked,
    verified_mismatch,
    conflicted,
  };
}

module.exports = {
  computeGosStatus,
  walkFiles,
  sha256File,
};
