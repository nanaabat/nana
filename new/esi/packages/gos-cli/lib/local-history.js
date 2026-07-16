/**
 * Local GOS history under `.gos/` (working-tree vault folder).
 *
 * `.gos` owns local history: tip refs, moment records, cheap status index.
 * Esi/GOS pool owns shared CAS for collab sync; status never needs the network.
 *
 * Cheap status: compare size + mtime to index. Full hash only on seal or --hash.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const STATUS_CLEAN = "clean";
const STATUS_MODIFIED = "modified";
const STATUS_UNTRACKED = "untracked";
const STATUS_MISSING = "missing";

function gosRoot(cwd = process.cwd()) {
  return path.join(cwd, ".gos");
}

function encodeSheetKey(sheetKey) {
  return Buffer.from(String(sheetKey || ""), "utf8").toString("base64url");
}

function decodeSheetKey(encoded) {
  return Buffer.from(String(encoded || ""), "base64url").toString("utf8");
}

function ensureGosDirs(cwd = process.cwd()) {
  const root = gosRoot(cwd);
  for (const rel of ["", "refs/tips", "moments", "index", "objects"]) {
    fs.mkdirSync(path.join(root, rel), { recursive: true });
  }
  return root;
}

function configPath(cwd = process.cwd()) {
  return path.join(gosRoot(cwd), "config.json");
}

function statusIndexPath(cwd = process.cwd()) {
  return path.join(gosRoot(cwd), "index", "status.json");
}

function tipRefPath(sheetKey, laneKey = "main", cwd = process.cwd()) {
  const lane = String(laneKey || "main").trim() || "main";
  return path.join(gosRoot(cwd), "refs", "tips", lane, `${encodeSheetKey(sheetKey)}.json`);
}

function momentPath(momentId, cwd = process.cwd()) {
  return path.join(gosRoot(cwd), "moments", `${momentId}.json`);
}

function loadJson(filePath, fallback = null) {
  if (!fs.existsSync(filePath)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
}

function saveJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
}

function loadConfig(cwd = process.cwd()) {
  const p = configPath(cwd);
  if (!fs.existsSync(p)) {
    throw new Error(`Missing ${p}. Run: gos init --vault <vault_id>`);
  }
  return JSON.parse(fs.readFileSync(p, "utf8"));
}

function saveConfig(cfg, cwd = process.cwd()) {
  ensureGosDirs(cwd);
  saveJson(configPath(cwd), cfg);
}

function loadStatusIndex(cwd = process.cwd()) {
  const raw = loadJson(statusIndexPath(cwd), null);
  if (!raw || typeof raw !== "object") {
    return { schema: "gos_status_index_v1", sheets: {} };
  }
  if (!raw.sheets || typeof raw.sheets !== "object") raw.sheets = {};
  raw.schema = "gos_status_index_v1";
  return raw;
}

function saveStatusIndex(index, cwd = process.cwd()) {
  ensureGosDirs(cwd);
  index.schema = "gos_status_index_v1";
  index.updated_at = new Date().toISOString();
  saveJson(statusIndexPath(cwd), index);
}

/** Record a sealed/pulled moment into local history (.gos owns this). */
function recordLocalMoment(moment, opts = {}) {
  const cwd = opts.cwd || process.cwd();
  if (!moment || !moment.id) throw new Error("moment.id required");
  ensureGosDirs(cwd);

  const sheetKey = String(moment.sheet_key || "").trim();
  const laneKey = String(moment.lane_key || opts.laneKey || "main").trim() || "main";
  const fileBlobHash =
    (moment.manifest && moment.manifest.file_blob_hash) || opts.fileBlobHash || null;
  const totalSize =
    (moment.manifest && moment.manifest.total_size) != null
      ? Number(moment.manifest.total_size)
      : opts.totalSize != null
        ? Number(opts.totalSize)
        : null;

  const localMoment = {
    schema: "gos_local_moment_v1",
    id: moment.id,
    vault_id: moment.vault_id,
    created_by: moment.created_by || null,
    parent_moment_id: moment.parent_moment_id || null,
    label: moment.label || "",
    sheet_key: sheetKey,
    lane_key: laneKey,
    mode: moment.mode || "sheet_file",
    manifest: moment.manifest || null,
    created_at: moment.created_at || new Date().toISOString(),
    recorded_at: new Date().toISOString(),
  };
  saveJson(momentPath(moment.id, cwd), localMoment);

  const tip = {
    schema: "gos_tip_ref_v1",
    sheet_key: sheetKey,
    lane_key: laneKey,
    moment_id: moment.id,
    file_blob_hash: fileBlobHash,
    total_size: totalSize,
    label: localMoment.label,
    updated_at: new Date().toISOString(),
  };
  saveJson(tipRefPath(sheetKey, laneKey, cwd), tip);

  // Update working-tree status index for this sheet (cheap baseline).
  if (opts.workPath && fs.existsSync(opts.workPath)) {
    const st = fs.statSync(opts.workPath);
    const index = loadStatusIndex(cwd);
    index.sheets[sheetKey] = {
      sheet_key: sheetKey,
      lane_key: laneKey,
      rel_path: opts.relPath || sheetKey,
      size: st.size,
      mtime_ms: Math.floor(st.mtimeMs),
      file_blob_hash: fileBlobHash,
      tip_moment_id: moment.id,
      tip_file_blob_hash: fileBlobHash,
      updated_at: new Date().toISOString(),
    };
    saveStatusIndex(index, cwd);
  } else if (fileBlobHash) {
    const index = loadStatusIndex(cwd);
    const prev = index.sheets[sheetKey] || {};
    index.sheets[sheetKey] = {
      ...prev,
      sheet_key: sheetKey,
      lane_key: laneKey,
      tip_moment_id: moment.id,
      tip_file_blob_hash: fileBlobHash,
      file_blob_hash: prev.file_blob_hash || fileBlobHash,
      updated_at: new Date().toISOString(),
    };
    saveStatusIndex(index, cwd);
  }

  return { tip, localMoment };
}

function listLocalTips(laneKey = "main", cwd = process.cwd()) {
  const lane = String(laneKey || "main").trim() || "main";
  const dir = path.join(gosRoot(cwd), "refs", "tips", lane);
  if (!fs.existsSync(dir)) return [];
  const tips = [];
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith(".json")) continue;
    const tip = loadJson(path.join(dir, name), null);
    if (tip && tip.sheet_key) tips.push(tip);
  }
  return tips.sort((a, b) => String(a.sheet_key).localeCompare(String(b.sheet_key)));
}

function listLocalMoments(opts = {}) {
  const cwd = opts.cwd || process.cwd();
  const dir = path.join(gosRoot(cwd), "moments");
  if (!fs.existsSync(dir)) return [];
  let rows = [];
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith(".json")) continue;
    const m = loadJson(path.join(dir, name), null);
    if (m && m.id) rows.push(m);
  }
  if (opts.sheetKey) {
    const sk = String(opts.sheetKey);
    rows = rows.filter((m) => m.sheet_key === sk);
  }
  if (opts.laneKey) {
    const lk = String(opts.laneKey);
    rows = rows.filter((m) => (m.lane_key || "main") === lk);
  }
  rows.sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
  const limit = Math.min(Math.max(Number(opts.limit) || 50, 1), 200);
  return rows.slice(0, limit);
}

/**
 * Cheap dirty check: size + mtime vs status index.
 * Does not read file bytes. Optional verifyHash for expensive path.
 */
function classifyWorktreeEntry(entry, opts = {}) {
  const abs = entry.absPath;
  const indexed = entry.indexed || null;
  const tipHash = indexed && indexed.tip_file_blob_hash;

  if (!fs.existsSync(abs)) {
    if (indexed && indexed.tip_moment_id) {
      return { sheet_key: entry.sheetKey, status: STATUS_MISSING, reason: "file_missing" };
    }
    return null;
  }

  const st = fs.statSync(abs);
  if (!st.isFile()) return null;

  if (!indexed || !indexed.tip_moment_id) {
    return {
      sheet_key: entry.sheetKey,
      status: STATUS_UNTRACKED,
      size: st.size,
      mtime_ms: Math.floor(st.mtimeMs),
    };
  }

  const sizeMatch = Number(indexed.size) === st.size;
  const mtimeMatch = Number(indexed.mtime_ms) === Math.floor(st.mtimeMs);

  if (sizeMatch && mtimeMatch) {
    return {
      sheet_key: entry.sheetKey,
      status: STATUS_CLEAN,
      size: st.size,
      mtime_ms: Math.floor(st.mtimeMs),
      tip_moment_id: indexed.tip_moment_id,
      file_blob_hash: indexed.file_blob_hash || tipHash || null,
    };
  }

  // Cheap dirty: metadata changed. Optional full hash only when requested.
  if (opts.verifyHash) {
    const hash = sha256FileSync(abs);
    if (tipHash && hash === tipHash) {
      // Content same; refresh index timestamps for next cheap pass.
      return {
        sheet_key: entry.sheetKey,
        status: STATUS_CLEAN,
        size: st.size,
        mtime_ms: Math.floor(st.mtimeMs),
        tip_moment_id: indexed.tip_moment_id,
        file_blob_hash: hash,
        refreshed_index: true,
      };
    }
    return {
      sheet_key: entry.sheetKey,
      status: STATUS_MODIFIED,
      size: st.size,
      mtime_ms: Math.floor(st.mtimeMs),
      tip_moment_id: indexed.tip_moment_id,
      file_blob_hash: hash,
      tip_file_blob_hash: tipHash,
      reason: "hash_mismatch",
    };
  }

  return {
    sheet_key: entry.sheetKey,
    status: STATUS_MODIFIED,
    size: st.size,
    mtime_ms: Math.floor(st.mtimeMs),
    tip_moment_id: indexed.tip_moment_id,
    tip_file_blob_hash: tipHash || null,
    reason: sizeMatch ? "mtime_changed" : "size_changed",
  };
}

function sha256FileSync(filePath) {
  const hash = crypto.createHash("sha256");
  hash.update(fs.readFileSync(filePath));
  return hash.digest("hex");
}

function shouldSkipRel(rel) {
  const n = rel.replace(/\\/g, "/");
  if (!n || n === ".") return true;
  if (n === ".gos" || n.startsWith(".gos/")) return true;
  if (n === ".ooo" || n.startsWith(".ooo/")) return true;
  if (n === ".git" || n.startsWith(".git/")) return true;
  if (n.includes("/.")) {
    // skip hidden segments except we already handled roots
    const parts = n.split("/");
    if (parts.some((p) => p.startsWith(".") && p !== "." && p !== "..")) return true;
  }
  return false;
}

function walkFiles(rootDir, maxFiles = 5000) {
  const out = [];
  const stack = [""];
  while (stack.length && out.length < maxFiles) {
    const rel = stack.pop();
    const abs = rel ? path.join(rootDir, rel) : rootDir;
    let entries;
    try {
      entries = fs.readdirSync(abs, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const ent of entries) {
      const childRel = rel ? `${rel}/${ent.name}` : ent.name;
      const norm = childRel.replace(/\\/g, "/");
      if (shouldSkipRel(norm)) continue;
      if (ent.isDirectory()) {
        stack.push(norm);
      } else if (ent.isFile()) {
        out.push(norm);
      }
    }
  }
  return out;
}

/**
 * Cheap vault status against linked working tree (cwd).
 * Uses .gos/index/status.json + tip refs. No network. No full-file hash by default.
 */
function computeStatus(opts = {}) {
  const cwd = opts.cwd || process.cwd();
  const laneKey = String(opts.laneKey || "main").trim() || "main";
  const verifyHash = Boolean(opts.verifyHash);
  const index = loadStatusIndex(cwd);
  const tips = listLocalTips(laneKey, cwd);
  const tipBySheet = new Map(tips.map((t) => [t.sheet_key, t]));

  const sheetKeys = new Set([
    ...Object.keys(index.sheets || {}),
    ...tips.map((t) => t.sheet_key),
  ]);

  // Discover files in working tree (cheap readdir; no hashing).
  const files = walkFiles(cwd, opts.maxFiles || 5000);
  for (const rel of files) {
    sheetKeys.add(rel.replace(/\\/g, "/"));
  }

  const rows = [];
  for (const sheetKey of [...sheetKeys].sort()) {
    const indexed = index.sheets[sheetKey] || null;
    const tip = tipBySheet.get(sheetKey) || null;
    const mergedIndex = indexed
      ? {
          ...indexed,
          tip_moment_id: indexed.tip_moment_id || (tip && tip.moment_id) || null,
          tip_file_blob_hash:
            indexed.tip_file_blob_hash || (tip && tip.file_blob_hash) || null,
        }
      : tip
        ? {
            tip_moment_id: tip.moment_id,
            tip_file_blob_hash: tip.file_blob_hash,
            size: tip.total_size,
            mtime_ms: null,
          }
        : null;

    const relPath = (indexed && indexed.rel_path) || sheetKey;
    const absPath = path.resolve(cwd, relPath);
    const row = classifyWorktreeEntry(
      { sheetKey, absPath, indexed: mergedIndex },
      { verifyHash }
    );
    if (!row) continue;

    // Refresh index when hash proves clean after mtime drift.
    if (row.refreshed_index) {
      index.sheets[sheetKey] = {
        sheet_key: sheetKey,
        lane_key: laneKey,
        rel_path: relPath,
        size: row.size,
        mtime_ms: row.mtime_ms,
        file_blob_hash: row.file_blob_hash,
        tip_moment_id: row.tip_moment_id,
        tip_file_blob_hash: row.file_blob_hash,
        updated_at: new Date().toISOString(),
      };
      saveStatusIndex(index, cwd);
    }

    rows.push(row);
  }

  return {
    schema: "gos_status_v1",
    vault_folder: cwd,
    lane_key: laneKey,
    cheap: !verifyHash,
    summary: {
      clean: rows.filter((r) => r.status === STATUS_CLEAN).length,
      modified: rows.filter((r) => r.status === STATUS_MODIFIED).length,
      untracked: rows.filter((r) => r.status === STATUS_UNTRACKED).length,
      missing: rows.filter((r) => r.status === STATUS_MISSING).length,
    },
    sheets: rows,
  };
}

function initLocalVault(opts) {
  const cwd = opts.cwd || process.cwd();
  ensureGosDirs(cwd);
  const cfg = {
    schema_version: 2,
    product: "gos_core",
    vault_id: opts.vaultId,
    web_origin: opts.webOrigin || null,
    working_tree: cwd,
    note:
      ".gos owns local history (tips, moments, status index). Dev pool is for collab sync. gos status is cheap (size+mtime).",
  };
  saveConfig(cfg, cwd);
  saveStatusIndex({ schema: "gos_status_index_v1", sheets: {} }, cwd);
  const headPath = path.join(gosRoot(cwd), "HEAD");
  if (!fs.existsSync(headPath)) {
    fs.writeFileSync(headPath, "ref: tips/main\n", "utf8");
  }
  return cfg;
}

module.exports = {
  STATUS_CLEAN,
  STATUS_MODIFIED,
  STATUS_UNTRACKED,
  STATUS_MISSING,
  gosRoot,
  encodeSheetKey,
  decodeSheetKey,
  ensureGosDirs,
  configPath,
  loadConfig,
  saveConfig,
  loadStatusIndex,
  saveStatusIndex,
  recordLocalMoment,
  listLocalTips,
  listLocalMoments,
  classifyWorktreeEntry,
  computeStatus,
  initLocalVault,
  tipRefPath,
  momentPath,
  shouldSkipRel,
  walkFiles,
};
