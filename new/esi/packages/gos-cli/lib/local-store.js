/**
 * Local GOS history under .gos/ (owns refs, moment cache, working index).
 * See ooo/docs/gos-local.md
 */
const fs = require("fs");
const path = require("path");

const WORKING_SCHEMA = "gos_working_index_v1";

function gosRoot(cwd = process.cwd()) {
  return path.join(cwd, ".gos");
}

function ensureGosLayout(cwd = process.cwd()) {
  const root = gosRoot(cwd);
  for (const rel of ["refs/sheets", "moments", "index", "objects"]) {
    fs.mkdirSync(path.join(root, rel), { recursive: true });
  }
  const workingPath = path.join(root, "index", "working.json");
  if (!fs.existsSync(workingPath)) {
    fs.writeFileSync(
      workingPath,
      JSON.stringify(emptyWorkingIndex(), null, 2),
      "utf8"
    );
  }
  return root;
}

function emptyWorkingIndex() {
  return { schema: WORKING_SCHEMA, sheets: {} };
}

function encodeSheetKey(sheetKey) {
  return Buffer.from(String(sheetKey), "utf8").toString("base64url");
}

function refPath(sheetKey, laneKey, cwd = process.cwd()) {
  return path.join(
    gosRoot(cwd),
    "refs",
    "sheets",
    encodeSheetKey(sheetKey),
    String(laneKey || "main")
  );
}

function momentPath(momentId, cwd = process.cwd()) {
  return path.join(gosRoot(cwd), "moments", `${momentId}.json`);
}

function workingIndexPath(cwd = process.cwd()) {
  return path.join(gosRoot(cwd), "index", "working.json");
}

function readWorkingIndex(cwd = process.cwd()) {
  const p = workingIndexPath(cwd);
  if (!fs.existsSync(p)) return emptyWorkingIndex();
  try {
    const raw = JSON.parse(fs.readFileSync(p, "utf8"));
    if (!raw || typeof raw !== "object") return emptyWorkingIndex();
    return {
      schema: WORKING_SCHEMA,
      sheets: raw.sheets && typeof raw.sheets === "object" ? raw.sheets : {},
    };
  } catch {
    return emptyWorkingIndex();
  }
}

function writeWorkingIndex(index, cwd = process.cwd()) {
  const root = gosRoot(cwd);
  fs.mkdirSync(path.join(root, "index"), { recursive: true });
  const payload = {
    schema: WORKING_SCHEMA,
    sheets: index.sheets || {},
  };
  fs.writeFileSync(workingIndexPath(cwd), JSON.stringify(payload, null, 2), "utf8");
}

function writeRef(sheetKey, laneKey, momentId, cwd = process.cwd()) {
  ensureGosLayout(cwd);
  const p = refPath(sheetKey, laneKey, cwd);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, `${String(momentId).trim()}\n`, "utf8");
}

function readRef(sheetKey, laneKey, cwd = process.cwd()) {
  const p = refPath(sheetKey, laneKey, cwd);
  if (!fs.existsSync(p)) return null;
  const id = fs.readFileSync(p, "utf8").trim();
  return id || null;
}

function writeMomentCache(moment, cwd = process.cwd()) {
  if (!moment?.id) return;
  ensureGosLayout(cwd);
  const summary = {
    id: moment.id,
    vault_id: moment.vault_id,
    created_by: moment.created_by,
    parent_moment_id: moment.parent_moment_id ?? null,
    label: moment.label,
    sheet_key: moment.sheet_key,
    lane_key: moment.lane_key || "main",
    mode: moment.mode || "sheet_file",
    created_at: moment.created_at,
    file_blob_hash: moment.manifest?.file_blob_hash ?? null,
    total_size: moment.manifest?.total_size ?? null,
    original_filename: moment.manifest?.original_filename ?? null,
    manifest: moment.manifest ?? null,
  };
  fs.writeFileSync(momentPath(moment.id, cwd), JSON.stringify(summary, null, 2), "utf8");
}

function readMomentCache(momentId, cwd = process.cwd()) {
  const p = momentPath(momentId, cwd);
  if (!fs.existsSync(p)) return null;
  try {
    return JSON.parse(fs.readFileSync(p, "utf8"));
  } catch {
    return null;
  }
}

/**
 * Record Seal/Land into .gos history + cheap working fingerprint.
 * @param {{ sheetKey: string, absPath: string, moment: object, laneKey?: string, fileBlobHash?: string }} opts
 */
function recordWorkingSheet(opts, cwd = process.cwd()) {
  const sheetKey = String(opts.sheetKey);
  const absPath = path.resolve(opts.absPath);
  const st = fs.statSync(absPath);
  const laneKey = opts.laneKey || opts.moment?.lane_key || "main";
  const moment = opts.moment;
  if (moment?.id) {
    writeMomentCache(moment, cwd);
    writeRef(sheetKey, laneKey, moment.id, cwd);
  }
  const index = readWorkingIndex(cwd);
  index.sheets[sheetKey] = {
    relpath: sheetKey,
    size: st.size,
    mtime_ms: Math.trunc(st.mtimeMs),
    file_blob_hash:
      opts.fileBlobHash ||
      moment?.manifest?.file_blob_hash ||
      index.sheets[sheetKey]?.file_blob_hash ||
      null,
    moment_id: moment?.id || null,
    lane_key: laneKey,
    recorded_at: new Date().toISOString(),
  };
  writeWorkingIndex(index, cwd);
  return index.sheets[sheetKey];
}

function listLocalMoments(opts = {}, cwd = process.cwd()) {
  const dir = path.join(gosRoot(cwd), "moments");
  if (!fs.existsSync(dir)) return [];
  const sheetKey = opts.sheetKey ? String(opts.sheetKey) : null;
  const laneKey = opts.laneKey ? String(opts.laneKey) : null;
  const limit = Math.min(Math.max(Number(opts.limit) || 50, 1), 200);
  const rows = [];
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith(".json")) continue;
    const m = readMomentCache(name.replace(/\.json$/, ""), cwd);
    if (!m) continue;
    if (sheetKey && m.sheet_key !== sheetKey) continue;
    if (laneKey && (m.lane_key || "main") !== laneKey) continue;
    rows.push(m);
  }
  rows.sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
  return rows.slice(0, limit);
}

module.exports = {
  WORKING_SCHEMA,
  gosRoot,
  ensureGosLayout,
  encodeSheetKey,
  readWorkingIndex,
  writeWorkingIndex,
  writeRef,
  readRef,
  writeMomentCache,
  readMomentCache,
  recordWorkingSheet,
  listLocalMoments,
  emptyWorkingIndex,
};
