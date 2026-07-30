#!/usr/bin/env node
/**
 * GOS CLI — Geometry Object Store (CAD sheet Seal / pull).
 *
 * `.gos/` owns local history (tips, moments, cheap status index).
 * Esi pool owns shared CAS for collab. `gos status` is local and cheap.
 *
 * Auth: ESI_ACCESS_TOKEN. Config: .gos/config.json
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const pkg = require("../package.json");
const local = require("../lib/local-history.js");

const CHUNK_DEFAULT = 4 * 1024 * 1024;
const WHOLE_THRESHOLD = 64 * 1024 * 1024;

function usage() {
  process.stdout.write(`gos ${pkg.version} — GOS (Geometry Object Store) for CAD sheets

Public monthly product: pay on Esi, then Seal. No beta invite code.

Local folder = vault working tree. .gos owns local history.
gos status is cheap (size + mtime; no full hash unless --hash).

Commands:
  gos clone --vault <id> [--dir <path>] [--web-origin <url>] [--lane <key>]
  gos init --vault <id> [--web-origin <url>]
  gos status [--lane <key>] [--hash]
  gos plan <file>
  gos seal <file> [--label <text>] [--sheet-key <path>] [--lane <key>]
  gos seal --vault [--lane <key>] [--label <text>]   # Seal all dirty sheets (push sheets)
  gos zip <file> --ours <moment> --theirs <moment> [--ops <json>] [--label <text>]
  gos log [--sheet-key <path>] [--lane <key>] [--remote]
  gos pull [--moment <id>] [--sheet-key <path>] [--lane <key>] [--out <file>]
  gos pull --vault [--lane <key>]                    # Pull all main tips into folder
  gos version | help

Clone = create working-tree folder + .gos + pull vault tips (design source control).
Seal = push sheet pieces + moment. Pull = fetch objects into working tree.
Zip = human rejoin same sheet (post-merge file) onto main. See ooo/docs/gos-zip.md.
Parallel work = lanes (not Git branch culture). CAS units = pieces (not "blobs").

Env:
  ESI_ACCESS_TOKEN   Optional override. Prefer ~/.esi/gos-credentials.json from setup.
  ESI_WEB_ORIGIN     Default API origin (or credentials / .gos/config.json)
`);
}

function homeDir() {
  return process.env.USERPROFILE || process.env.HOME || "";
}

function readUserCredentials() {
  const home = homeDir();
  if (!home) return null;
  const p = path.join(home, ".esi", "gos-credentials.json");
  try {
    if (!fs.existsSync(p)) return null;
    const j = JSON.parse(fs.readFileSync(p, "utf8"));
    if (!j || typeof j !== "object") return null;
    return j;
  } catch {
    return null;
  }
}

function originFrom(cfg) {
  const creds = readUserCredentials();
  const o = (
    process.env.ESI_WEB_ORIGIN ||
    process.env.NEXT_PUBLIC_APP_URL ||
    (creds && creds.web_origin) ||
    cfg.web_origin ||
    ""
  )
    .toString()
    .replace(/\/+$/, "");
  if (!o) throw new Error("Set web_origin in .gos/config.json or run GOS CLI setup while signed in");
  return o;
}

function token() {
  const fromEnv = (process.env.ESI_ACCESS_TOKEN || "").trim();
  if (fromEnv) return fromEnv;
  const creds = readUserCredentials();
  const fromFile = creds && typeof creds.access_token === "string" ? creds.access_token.trim() : "";
  if (fromFile) return fromFile;
  throw new Error(
    "Not authorized. Run Set up GOS CLI while signed in on tryesi.com (writes ~/.esi/gos-credentials.json)."
  );
}

async function api(cfg, method, apiPath, body) {
  const url = `${originFrom(cfg)}${apiPath}`;
  const res = await fetch(url, {
    method,
    headers: {
      authorization: `Bearer ${token()}`,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: body != null ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { error: text };
  }
  if (!res.ok) {
    const err = (json && (json.error || json.message)) || res.statusText;
    const e = new Error(String(err));
    e.status = res.status;
    e.body = json;
    throw e;
  }
  return json;
}

function sha256File(filePath) {
  const hash = crypto.createHash("sha256");
  hash.update(fs.readFileSync(filePath));
  return hash.digest("hex");
}

function sha256Buf(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function planChunks(totalSize) {
  if (totalSize <= WHOLE_THRESHOLD) {
    return {
      chunk_size: null,
      chunks: [{ index: 0, offset: 0, length: totalSize, kind: "sheet_whole" }],
    };
  }
  const chunks = [];
  let offset = 0;
  let index = 0;
  while (offset < totalSize) {
    const length = Math.min(CHUNK_DEFAULT, totalSize - offset);
    chunks.push({ index, offset, length, kind: "sheet_chunk" });
    offset += length;
    index += 1;
  }
  return { chunk_size: CHUNK_DEFAULT, chunks };
}

function parseArgs(argv) {
  const out = { _: [], flags: {} };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--vault" && argv[i + 1]) {
      out.vault = argv[++i];
    } else if (a === "--web-origin" && argv[i + 1]) {
      out.webOrigin = argv[++i];
    } else if (a === "--label" && argv[i + 1]) {
      out.label = argv[++i];
    } else if (a === "--sheet-key" && argv[i + 1]) {
      out.sheetKey = argv[++i];
    } else if (a === "--moment" && argv[i + 1]) {
      out.moment = argv[++i];
    } else if (a === "--out" && argv[i + 1]) {
      out.out = argv[++i];
    } else if (a === "--lane" && argv[i + 1]) {
      out.lane = argv[++i];
    } else if (a === "--dir" && argv[i + 1]) {
      out.dir = argv[++i];
    } else if (a === "--ours" && argv[i + 1]) {
      out.ours = argv[++i];
    } else if (a === "--theirs" && argv[i + 1]) {
      out.theirs = argv[++i];
    } else if (a === "--ops" && argv[i + 1]) {
      out.ops = argv[++i];
    } else if (a === "--from-lane" && argv[i + 1]) {
      out.fromLane = argv[++i];
    } else if (a === "--into-lane" && argv[i + 1]) {
      out.intoLane = argv[++i];
    } else if (a === "--host-tool" && argv[i + 1]) {
      out.hostTool = argv[++i];
    } else if (a === "--hash") {
      out.flags.hash = true;
    } else if (a === "--remote") {
      out.flags.remote = true;
    } else if (a === "--vault") {
      out.flags.vault = true;
    } else if (!a.startsWith("-")) {
      out._.push(a);
    }
  }
  return out;
}

function initCmd(argv) {
  const args = parseArgs(argv);
  if (!args.vault) {
    process.stderr.write("gos init requires --vault <id>\n");
    process.exit(1);
  }
  if (fs.existsSync(local.configPath())) {
    process.stderr.write(`Refusing to overwrite ${local.configPath()}\n`);
    process.exit(1);
  }
  const cfg = local.initLocalVault({
    vaultId: args.vault,
    webOrigin: (args.webOrigin || process.env.ESI_WEB_ORIGIN || "").replace(/\/+$/, "") || null,
  });
  process.stdout.write(
    JSON.stringify(
      {
        ok: true,
        gos_root: local.gosRoot(),
        config: cfg,
        note: ".gos owns local history. gos status is cheap (size+mtime).",
      },
      null,
      2
    ) + "\n"
  );
}

/** Pull every sheet_file tip on a lane into the current working tree. */
async function pullVaultTips(cfg, laneKey) {
  const q = new URLSearchParams({ vault_id: cfg.vault_id, lane_key: laneKey });
  const data = await api(cfg, "GET", `/api/gos/tips?${q.toString()}`);
  const tips = data.tips || [];
  const results = [];
  for (const tip of tips) {
    try {
      const momentMeta = (data.moments || []).find((m) => m.id === tip.moment_id) || {
        id: tip.moment_id,
        vault_id: cfg.vault_id,
        sheet_key: tip.sheet_key,
        lane_key: laneKey,
        label: tip.label || tip.sheet_key,
        mode: tip.mode || "sheet_file",
        manifest: {
          schema: "gos_sheet_manifest_v1",
          sheet_key: tip.sheet_key,
          file_blob_hash: tip.file_blob_hash,
          total_size: tip.total_size,
        },
        created_at: tip.created_at,
      };
      const one = await pullOneMoment(cfg, {
        momentId: tip.moment_id,
        sheetKey: tip.sheet_key,
        laneKey,
        momentMeta,
      });
      results.push(one);
    } catch (e) {
      results.push({
        sheet_key: tip.sheet_key,
        ok: false,
        error: e instanceof Error ? e.message : String(e),
      });
    }
  }
  return {
    ok: true,
    mode: "vault",
    lane_key: laneKey,
    pulled: results.filter((r) => r.ok !== false).length,
    failed: results.filter((r) => r.ok === false).length,
    results,
    local_history: ".gos",
  };
}

/**
 * Clone a vault into a new working-tree folder (design source control).
 * = mkdir + .gos init + pull all tip sheets.
 */
async function cloneCmd(argv) {
  const args = parseArgs(argv);
  if (!args.vault) {
    process.stderr.write("gos clone requires --vault <id>\n");
    process.exit(1);
  }
  const laneKey = args.lane || "main";
  const short = String(args.vault).replace(/-/g, "").slice(0, 8);
  const target = path.resolve(args.dir || `./gos-vault-${short}`);
  if (fs.existsSync(target)) {
    const entries = fs.readdirSync(target).filter((n) => n !== "." && n !== "..");
    if (entries.length) {
      throw new Error(`Clone target not empty: ${target}`);
    }
  } else {
    fs.mkdirSync(target, { recursive: true });
  }

  const prev = process.cwd();
  process.chdir(target);
  try {
    if (fs.existsSync(local.configPath())) {
      throw new Error(`Refusing to overwrite ${local.configPath()}`);
    }
    const webOrigin =
      (args.webOrigin || process.env.ESI_WEB_ORIGIN || "").replace(/\/+$/, "") || null;
    const cfg = local.initLocalVault({
      vaultId: args.vault,
      webOrigin,
      cwd: target,
    });
    // initLocalVault used cwd opt but we're already chdir'd; reload from cwd
    const liveCfg = local.loadConfig();
    if (!liveCfg.web_origin && webOrigin) {
      liveCfg.web_origin = webOrigin;
      local.saveConfig(liveCfg);
    }
    const pullReport = await pullVaultTips(local.loadConfig(), laneKey);
    process.stdout.write(
      JSON.stringify(
        {
          ok: true,
          cloned: true,
          working_tree: target,
          vault_id: args.vault,
          lane_key: laneKey,
          gos_root: local.gosRoot(),
          config: cfg,
          pull: pullReport,
          note: "Working tree = folder of sheets. Seal pushes pieces; pull fetches objects. Parallel work = lanes.",
        },
        null,
        2
      ) + "\n"
    );
  } finally {
    process.chdir(prev);
  }
}

function statusCmd(argv) {
  const args = parseArgs(argv);
  local.loadConfig();
  const report = local.computeStatus({
    laneKey: args.lane || "main",
    verifyHash: Boolean(args.flags.hash),
  });
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
}

async function planCmd(argv) {
  const args = parseArgs(argv);
  const file = args._[0];
  if (!file) throw new Error("gos plan <file>");
  const st = fs.statSync(file);
  const planned = planChunks(st.size);
  process.stdout.write(
    JSON.stringify({ total_size: st.size, ...planned }, null, 2) + "\n"
  );
}

async function sealOneSheet(cfg, opts) {
  const abs = path.resolve(opts.file);
  const st = fs.statSync(abs);
  const fd = fs.openSync(abs, "r");
  const planned = planChunks(st.size);
  const fileHash = sha256File(abs);
  const cwd = process.cwd();
  const rel = path.relative(cwd, abs).replace(/\\/g, "/");
  const sheetKey =
    opts.sheetKey || (rel && !rel.startsWith("..") ? rel : path.basename(abs));
  const label = opts.label || `Seal ${path.basename(abs)}`;
  const laneKey = opts.laneKey || "main";

  const chunkRefs = [];
  let uploadedBytes = 0;
  let reusedBytes = 0;

  try {
    for (const c of planned.chunks) {
      const buf = Buffer.alloc(c.length);
      fs.readSync(fd, buf, 0, c.length, c.offset);
      const blobHash = sha256Buf(buf);
      const has = await api(cfg, "POST", "/api/gos/pieces/has", {
        vault_id: cfg.vault_id,
        blob_hash: blobHash,
        byte_size: c.length,
      });
      if (!has.exists) {
        const pre = await api(cfg, "POST", "/api/gos/pieces/presign", {
          vault_id: cfg.vault_id,
          blob_hash: blobHash,
          byte_size: c.length,
          mime_type: "application/octet-stream",
        });
        if (!pre.exists) {
          const put = await fetch(pre.signedUrl, {
            method: "PUT",
            headers: {
              "content-type": pre.mime_type || "application/octet-stream",
            },
            body: buf,
          });
          if (!put.ok) {
            throw new Error(`Upload failed for chunk ${c.index}: ${put.status}`);
          }
          await api(cfg, "POST", "/api/gos/pieces/complete", {
            vault_id: cfg.vault_id,
            blob_hash: blobHash,
            byte_size: c.length,
            mime_type: "application/octet-stream",
          });
          uploadedBytes += c.length;
        } else {
          reusedBytes += c.length;
        }
      } else {
        reusedBytes += c.length;
      }
      chunkRefs.push({
        index: c.index,
        blob_hash: blobHash,
        byte_size: c.length,
        kind: c.kind,
      });
    }
  } finally {
    fs.closeSync(fd);
  }

  let parentMomentId = null;
  const localTips = local.listLocalTips(laneKey);
  const localTip = localTips.find((t) => t.sheet_key === sheetKey);
  if (localTip && localTip.moment_id) {
    parentMomentId = localTip.moment_id;
  } else {
    try {
      const hq = new URLSearchParams({
        vault_id: cfg.vault_id,
        sheet_key: sheetKey,
        lane_key: laneKey,
        head: "1",
      });
      const head = await api(cfg, "GET", `/api/gos/moments?${hq.toString()}`);
      parentMomentId = head.moment?.id || null;
    } catch {
      parentMomentId = null;
    }
  }

  const sealed = await api(cfg, "POST", "/api/gos/seal", {
    vault_id: cfg.vault_id,
    label,
    sheet_key: sheetKey,
    original_filename: path.basename(abs),
    total_size: st.size,
    chunk_size: planned.chunk_size,
    file_blob_hash: fileHash,
    chunks: chunkRefs,
    parent_moment_id: parentMomentId,
    lane_key: laneKey,
    mode: "sheet_file",
  });

  if (sealed.moment) {
    local.recordLocalMoment(sealed.moment, {
      workPath: abs,
      relPath: sheetKey,
      fileBlobHash: fileHash,
      totalSize: st.size,
      laneKey: sealed.moment.lane_key || laneKey,
    });
  }

  return {
    ok: true,
    sheet_key: sheetKey,
    moment_id: sealed.moment?.id,
    file_bytes: st.size,
    uploaded_bytes: uploadedBytes,
    reused_bytes: reusedBytes,
    concurrent: Boolean(sealed.concurrent),
    lane_key: sealed.moment?.lane_key || laneKey,
    message: sealed.message || null,
    moment: sealed.moment,
  };
}

async function sealCmd(argv) {
  const args = parseArgs(argv);
  const cfg = local.loadConfig();
  const laneKey = args.lane || "main";

  if (args.flags.vault) {
    const status = local.computeStatus({ laneKey, verifyHash: false });
    const dirty = (status.sheets || []).filter(
      (s) => s.status === local.STATUS_MODIFIED || s.status === local.STATUS_UNTRACKED
    );
    const results = [];
    for (const row of dirty) {
      const abs = path.resolve(process.cwd(), row.sheet_key);
      if (!fs.existsSync(abs)) {
        results.push({ sheet_key: row.sheet_key, ok: false, error: "file_missing" });
        continue;
      }
      try {
        const one = await sealOneSheet(cfg, {
          file: abs,
          sheetKey: row.sheet_key,
          laneKey,
          label: args.label || `Vault Seal ${row.sheet_key}`,
        });
        results.push(one);
      } catch (e) {
        results.push({
          sheet_key: row.sheet_key,
          ok: false,
          error: e instanceof Error ? e.message : String(e),
        });
      }
    }
    process.stdout.write(
      JSON.stringify(
        {
          ok: true,
          mode: "vault",
          lane_key: laneKey,
          sealed: results.filter((r) => r.ok !== false).length,
          failed: results.filter((r) => r.ok === false).length,
          results,
        },
        null,
        2
      ) + "\n"
    );
    return;
  }

  const file = args._[0];
  if (!file) throw new Error("gos seal <file>  or  gos seal --vault");
  const one = await sealOneSheet(cfg, {
    file,
    sheetKey: args.sheetKey,
    laneKey,
    label: args.label,
  });
  process.stdout.write(JSON.stringify({ ...one, local_history: ".gos" }, null, 2) + "\n");
}

async function logCmd(argv) {
  const args = parseArgs(argv);
  const cfg = local.loadConfig();

  if (!args.flags.remote) {
    const moments = local.listLocalMoments({
      sheetKey: args.sheetKey || null,
      laneKey: args.lane || null,
    });
    process.stdout.write(
      JSON.stringify(
        {
          source: "local:.gos",
          moments,
        },
        null,
        2
      ) + "\n"
    );
    return;
  }

  const q = new URLSearchParams({ vault_id: cfg.vault_id });
  if (args.sheetKey) q.set("sheet_key", args.sheetKey);
  if (args.lane) q.set("lane_key", args.lane);
  const data = await api(cfg, "GET", `/api/gos/moments?${q.toString()}`);
  // Cache remote moments into .gos
  for (const m of data.moments || []) {
    local.recordLocalMoment(m, { laneKey: m.lane_key || args.lane || "main" });
  }
  process.stdout.write(
    JSON.stringify({ source: "remote", ...data }, null, 2) + "\n"
  );
}

async function pullOneMoment(cfg, opts) {
  const laneKey = opts.laneKey || "main";
  const momentId = opts.momentId;
  const mat = await api(cfg, "POST", "/api/gos/materialize", {
    vault_id: cfg.vault_id,
    moment_id: momentId,
  });
  const sheetKey = opts.sheetKey || mat.sheet_key || mat.original_filename || "sheet.bin";
  const outPath = path.resolve(opts.out || sheetKey);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const parts = [];
  for (const c of mat.chunks) {
    const res = await fetch(c.signed_url);
    if (!res.ok) throw new Error(`Download chunk ${c.index} failed: ${res.status}`);
    parts.push(Buffer.from(await res.arrayBuffer()));
  }
  const assembled = Buffer.concat(parts);
  const got = sha256Buf(assembled);
  if (mat.file_blob_hash && got !== mat.file_blob_hash) {
    throw new Error(`Hash mismatch after assemble: expected ${mat.file_blob_hash}, got ${got}`);
  }
  fs.writeFileSync(outPath, assembled);

  const momentForLocal = opts.momentMeta || {
    id: momentId,
    vault_id: cfg.vault_id,
    sheet_key: sheetKey,
    lane_key: laneKey,
    label: `Pull ${sheetKey}`,
    mode: "sheet_file",
    manifest: {
      schema: "gos_sheet_manifest_v1",
      sheet_key: sheetKey,
      original_filename: mat.original_filename || path.basename(outPath),
      total_size: assembled.length,
      file_blob_hash: got,
      chunks: [],
    },
    created_at: new Date().toISOString(),
  };
  if (!momentForLocal.manifest) {
    momentForLocal.manifest = {
      schema: "gos_sheet_manifest_v1",
      sheet_key: sheetKey,
      file_blob_hash: got,
      total_size: assembled.length,
    };
  } else {
    momentForLocal.manifest.file_blob_hash =
      momentForLocal.manifest.file_blob_hash || got;
  }

  const rel = path.relative(process.cwd(), outPath).replace(/\\/g, "/");
  local.recordLocalMoment(momentForLocal, {
    workPath: outPath,
    relPath: rel && !rel.startsWith("..") ? rel : sheetKey,
    fileBlobHash: got,
    totalSize: assembled.length,
    laneKey,
  });

  return {
    ok: true,
    sheet_key: sheetKey,
    out: outPath,
    bytes: assembled.length,
    file_blob_hash: got,
    moment_id: momentId,
  };
}

/**
 * Zip: Seal post-merge geometry for the same sheet onto into-lane (default main).
 * Host/user must have applied merge into <file> before calling.
 * Docs: ooo/docs/gos-zip.md
 */
async function zipCmd(argv) {
  const args = parseArgs(argv);
  const cfg = local.loadConfig();
  const file = args._[0];
  if (!file) throw new Error("gos zip <file> --ours <moment> --theirs <moment>");
  if (!args.ours || !args.theirs) {
    throw new Error("gos zip requires --ours <moment_id> and --theirs <moment_id>");
  }

  let ops = [];
  if (args.ops) {
    const raw = fs.existsSync(args.ops) ? fs.readFileSync(args.ops, "utf8") : args.ops;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error("--ops must be a JSON array");
    ops = parsed;
  }

  const abs = path.resolve(file);
  const st = fs.statSync(abs);
  const fd = fs.openSync(abs, "r");
  const planned = planChunks(st.size);
  const fileHash = sha256File(abs);
  const cwd = process.cwd();
  const rel = path.relative(cwd, abs).replace(/\\/g, "/");
  const sheetKey =
    args.sheetKey || (rel && !rel.startsWith("..") ? rel : path.basename(abs));
  const intoLane = args.intoLane || "main";
  const fromLane = args.fromLane || null;
  const label = args.label || `Zip → ${intoLane} (${sheetKey})`;

  const chunkRefs = [];
  let uploadedBytes = 0;
  let reusedBytes = 0;
  try {
    for (const c of planned.chunks) {
      const buf = Buffer.alloc(c.length);
      fs.readSync(fd, buf, 0, c.length, c.offset);
      const blobHash = sha256Buf(buf);
      const has = await api(cfg, "POST", "/api/gos/pieces/has", {
        vault_id: cfg.vault_id,
        blob_hash: blobHash,
        byte_size: c.length,
      });
      if (!has.exists) {
        const pre = await api(cfg, "POST", "/api/gos/pieces/presign", {
          vault_id: cfg.vault_id,
          blob_hash: blobHash,
          byte_size: c.length,
          mime_type: "application/octet-stream",
        });
        if (!pre.exists) {
          const put = await fetch(pre.signedUrl, {
            method: "PUT",
            headers: {
              "content-type": pre.mime_type || "application/octet-stream",
            },
            body: buf,
          });
          if (!put.ok) {
            throw new Error(`Upload failed for chunk ${c.index}: ${put.status}`);
          }
          await api(cfg, "POST", "/api/gos/pieces/complete", {
            vault_id: cfg.vault_id,
            blob_hash: blobHash,
            byte_size: c.length,
            mime_type: "application/octet-stream",
          });
          uploadedBytes += c.length;
        } else {
          reusedBytes += c.length;
        }
      } else {
        reusedBytes += c.length;
      }
      chunkRefs.push({
        index: c.index,
        blob_hash: blobHash,
        byte_size: c.length,
        kind: c.kind,
      });
    }
  } finally {
    fs.closeSync(fd);
  }

  const body = {
    vault_id: cfg.vault_id,
    mode: "sheet_file",
    label,
    sheet_key: sheetKey,
    ours_moment_id: args.ours,
    theirs_moment_id: args.theirs,
    into_lane_key: intoLane,
    host_tool: args.hostTool || null,
    ops,
    original_filename: path.basename(abs),
    total_size: st.size,
    chunk_size: planned.chunk_size,
    file_blob_hash: fileHash,
    chunks: chunkRefs,
  };
  if (fromLane) body.from_lane_key = fromLane;

  const zipped = await api(cfg, "POST", "/api/gos/zip", body);
  if (zipped.moment) {
    local.recordLocalMoment(zipped.moment, {
      workPath: abs,
      relPath: sheetKey,
      fileBlobHash: fileHash,
      totalSize: st.size,
      laneKey: zipped.moment.lane_key || intoLane,
    });
  }

  process.stdout.write(
    JSON.stringify(
      {
        ok: true,
        zip: true,
        sheet_key: sheetKey,
        moment_id: zipped.moment?.id,
        file_bytes: st.size,
        uploaded_bytes: uploadedBytes,
        reused_bytes: reusedBytes,
        concurrent: Boolean(zipped.concurrent),
        lane_key: zipped.moment?.lane_key || intoLane,
        zip_record: zipped.zip_record || null,
        message: zipped.message || null,
        local_history: ".gos",
      },
      null,
      2
    ) + "\n"
  );
}

async function pullCmd(argv) {
  const args = parseArgs(argv);
  const cfg = local.loadConfig();
  const laneKey = args.lane || "main";

  if (args.flags.vault) {
    const report = await pullVaultTips(cfg, laneKey);
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
    return;
  }

  let momentId = args.moment;
  let momentMeta = null;

  if (!momentId) {
    if (!args.sheetKey) {
      throw new Error("gos pull --vault  or  gos pull --sheet-key <path>  or  --moment <id>");
    }
    const localTip = local.listLocalTips(laneKey).find((t) => t.sheet_key === args.sheetKey);
    if (localTip && localTip.moment_id) {
      momentId = localTip.moment_id;
      momentMeta = local.listLocalMoments({ sheetKey: args.sheetKey, laneKey }).find(
        (m) => m.id === momentId
      );
    } else {
      const q = new URLSearchParams({
        vault_id: cfg.vault_id,
        sheet_key: args.sheetKey,
        lane_key: laneKey,
        head: "1",
      });
      const head = await api(cfg, "GET", `/api/gos/moments?${q.toString()}`);
      momentId = head.moment?.id;
      momentMeta = head.moment;
      if (!momentId) throw new Error("No head moment for that sheet_key / lane");
    }
  }

  const one = await pullOneMoment(cfg, {
    momentId,
    sheetKey: args.sheetKey,
    out: args.out,
    laneKey,
    momentMeta,
  });
  process.stdout.write(JSON.stringify({ ...one, local_history: ".gos" }, null, 2) + "\n");
}

async function main() {
  const cmd = process.argv[2] || "help";
  const rest = process.argv.slice(3);
  try {
    if (cmd === "help" || cmd === "-h" || cmd === "--help") return usage();
    if (cmd === "version" || cmd === "-v") {
      process.stdout.write(`${pkg.version}\n`);
      return;
    }
    if (cmd === "init") return initCmd(rest);
    if (cmd === "clone") return await cloneCmd(rest);
    if (cmd === "status") return statusCmd(rest);
    if (cmd === "plan") return await planCmd(rest);
    if (cmd === "seal") return await sealCmd(rest);
    if (cmd === "zip") return await zipCmd(rest);
    if (cmd === "log") return await logCmd(rest);
    if (cmd === "pull") return await pullCmd(rest);
    usage();
    process.exit(1);
  } catch (e) {
    process.stderr.write(`${e instanceof Error ? e.message : e}\n`);
    process.exit(1);
  }
}

main();
