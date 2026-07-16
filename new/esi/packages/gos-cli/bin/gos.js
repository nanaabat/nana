#!/usr/bin/env node
/**
 * GOS CLI — Geometry Object Store (CAD sheet Seal / pull).
 * Auth: ESI_ACCESS_TOKEN (Bearer) or cookie session via ESI_WEB_ORIGIN + browser.
 * Local history: .gos/ owns refs, moment cache, working index (see ooo/docs/gos-local.md).
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const pkg = require("../package.json");
const {
  ensureGosLayout,
  recordWorkingSheet,
  listLocalMoments,
  readRef,
  readMomentCache,
} = require("../lib/local-store");
const { computeGosStatus } = require("../lib/status");

const CHUNK_DEFAULT = 4 * 1024 * 1024;
const WHOLE_THRESHOLD = 64 * 1024 * 1024;

function usage() {
  process.stdout.write(`gos ${pkg.version} — GOS (Geometry Object Store) for CAD sheets

Public monthly product: pay on Esi, then Seal. No beta invite code.
Local history lives in .gos/ (status is cheap: size+mtime, no full hash by default).

Commands:
  gos init --vault <id> [--web-origin <url>]
  gos status [--verify] [--untracked]
  gos plan <file>
  gos seal <file> [--label <text>] [--sheet-key <path>] [--lane <key>]
  gos log [--sheet-key <path>] [--lane <key>] [--remote]
  gos pull [--moment <id>] [--sheet-key <path>] [--lane <key>] [--out <file>]
  gos version | help

Env:
  ESI_ACCESS_TOKEN   Bearer JWT (required for API calls)
  ESI_WEB_ORIGIN     Default API origin (or set in .gos/config.json)
`);
}

function configPath() {
  return path.join(process.cwd(), ".gos", "config.json");
}

function loadConfig() {
  const p = configPath();
  if (!fs.existsSync(p)) {
    throw new Error(`Missing ${p}. Run: gos init --vault <vault_id>`);
  }
  return JSON.parse(fs.readFileSync(p, "utf8"));
}

function saveConfig(cfg) {
  const dir = path.join(process.cwd(), ".gos");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(configPath(), JSON.stringify(cfg, null, 2), "utf8");
}

function originFrom(cfg) {
  const o = (
    process.env.ESI_WEB_ORIGIN ||
    process.env.NEXT_PUBLIC_APP_URL ||
    cfg.web_origin ||
    ""
  )
    .toString()
    .replace(/\/+$/, "");
  if (!o) throw new Error("Set web_origin in .gos/config.json or ESI_WEB_ORIGIN");
  return o;
}

function token() {
  const t = (process.env.ESI_ACCESS_TOKEN || "").trim();
  if (!t) throw new Error("Set ESI_ACCESS_TOKEN (Bearer JWT from Esi session)");
  return t;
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
  const out = { _: [] };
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
    } else if (a === "--verify") {
      out.verify = true;
    } else if (a === "--untracked") {
      out.untracked = true;
    } else if (a === "--remote") {
      out.remote = true;
    } else if (!a.startsWith("-")) {
      out._.push(a);
    }
  }
  return out;
}

function sheetKeyFromFile(abs, explicit) {
  if (explicit) return String(explicit).replace(/\\/g, "/").replace(/^\/+/, "");
  const rel = path.relative(process.cwd(), abs).replace(/\\/g, "/");
  if (!rel || rel.startsWith("..")) return path.basename(abs);
  return rel;
}

function initCmd(argv) {
  const args = parseArgs(argv);
  if (!args.vault) {
    process.stderr.write("gos init requires --vault <id>\n");
    process.exit(1);
  }
  if (fs.existsSync(configPath())) {
    process.stderr.write(`Refusing to overwrite ${configPath()}\n`);
    process.exit(1);
  }
  ensureGosLayout(process.cwd());
  const cfg = {
    schema_version: 2,
    product: "gos_core",
    vault_id: args.vault,
    web_origin: (args.webOrigin || process.env.ESI_WEB_ORIGIN || "").replace(/\/+$/, "") || null,
    note: ".gos owns local history. Pay on Esi (no beta code), set ESI_ACCESS_TOKEN, then gos seal <file>.",
  };
  saveConfig(cfg);
  process.stdout.write(`Created ${configPath()} (local history layout ready)\n`);
}

function statusCmd(argv) {
  const args = parseArgs(argv);
  if (!fs.existsSync(configPath()) && !fs.existsSync(path.join(process.cwd(), ".gos"))) {
    throw new Error("No .gos/ here. Run: gos init --vault <vault_id>");
  }
  const status = computeGosStatus({
    cwd: process.cwd(),
    verify: Boolean(args.verify),
    untracked: Boolean(args.untracked),
  });
  process.stdout.write(JSON.stringify(status, null, 2) + "\n");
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

async function sealCmd(argv) {
  const args = parseArgs(argv);
  const file = args._[0];
  if (!file) throw new Error("gos seal <file>");
  const cfg = loadConfig();
  const abs = path.resolve(file);
  const st = fs.statSync(abs);
  const fd = fs.openSync(abs, "r");
  const planned = planChunks(st.size);
  const fileHash = sha256File(abs);
  const sheetKey = sheetKeyFromFile(abs, args.sheetKey);
  const label = args.label || `Seal ${path.basename(abs)}`;
  ensureGosLayout(process.cwd());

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

  const laneKey = args.lane || "main";
  let parentMomentId = readRef(sheetKey, laneKey, process.cwd());
  if (!parentMomentId) {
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
    recordWorkingSheet(
      {
        sheetKey,
        absPath: abs,
        moment: sealed.moment,
        laneKey: sealed.moment.lane_key || laneKey,
        fileBlobHash: fileHash,
      },
      process.cwd()
    );
  }

  process.stdout.write(
    JSON.stringify(
      {
        ok: true,
        moment_id: sealed.moment?.id,
        file_bytes: st.size,
        uploaded_bytes: uploadedBytes,
        reused_bytes: reusedBytes,
        concurrent: Boolean(sealed.concurrent),
        lane_key: sealed.moment?.lane_key || laneKey,
        message: sealed.message || null,
        moment: sealed.moment,
        local_history: ".gos updated",
      },
      null,
      2
    ) + "\n"
  );
}

async function logCmd(argv) {
  const args = parseArgs(argv);
  const local = listLocalMoments(
    { sheetKey: args.sheetKey || null, laneKey: args.lane || null },
    process.cwd()
  );
  if (!args.remote && local.length) {
    process.stdout.write(
      JSON.stringify({ source: "local", moments: local }, null, 2) + "\n"
    );
    return;
  }
  const cfg = loadConfig();
  const q = new URLSearchParams({ vault_id: cfg.vault_id });
  if (args.sheetKey) q.set("sheet_key", args.sheetKey);
  if (args.lane) q.set("lane_key", args.lane);
  const data = await api(cfg, "GET", `/api/gos/moments?${q.toString()}`);
  process.stdout.write(
    JSON.stringify({ source: "remote", ...data }, null, 2) + "\n"
  );
}

async function pullCmd(argv) {
  const args = parseArgs(argv);
  const cfg = loadConfig();
  ensureGosLayout(process.cwd());
  let momentId = args.moment;
  const sheetKey = args.sheetKey || null;
  const laneKey = args.lane || "main";

  if (!momentId && sheetKey) {
    momentId = readRef(sheetKey, laneKey, process.cwd());
  }
  if (!momentId) {
    if (!sheetKey) throw new Error("gos pull needs --moment <id> or --sheet-key <path>");
    const q = new URLSearchParams({
      vault_id: cfg.vault_id,
      sheet_key: sheetKey,
      lane_key: laneKey,
      head: "1",
    });
    const head = await api(cfg, "GET", `/api/gos/moments?${q.toString()}`);
    momentId = head.moment?.id;
    if (!momentId) throw new Error("No head moment for that sheet_key / lane");
  }

  const mat = await api(cfg, "POST", "/api/gos/materialize", {
    vault_id: cfg.vault_id,
    moment_id: momentId,
  });

  const sheetKeyOut = sheetKey || mat.sheet_key || mat.original_filename || "sheet.bin";
  const outPath = path.resolve(
    args.out || (sheetKey ? path.join(process.cwd(), sheetKey) : null) || mat.original_filename || "sheet.bin"
  );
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

  const cached = readMomentCache(momentId, process.cwd());
  const moment = cached || {
    id: momentId,
    sheet_key: sheetKeyOut,
    lane_key: mat.lane_key || laneKey,
    manifest: {
      file_blob_hash: mat.file_blob_hash || got,
      total_size: mat.total_size || assembled.length,
      original_filename: mat.original_filename || path.basename(outPath),
    },
  };
  recordWorkingSheet(
    {
      sheetKey: sheetKeyOut,
      absPath: outPath,
      moment,
      laneKey: moment.lane_key || laneKey,
      fileBlobHash: got,
    },
    process.cwd()
  );

  process.stdout.write(
    JSON.stringify(
      {
        ok: true,
        out: outPath,
        bytes: assembled.length,
        file_blob_hash: got,
        moment_id: momentId,
        local_history: ".gos updated",
      },
      null,
      2
    ) + "\n"
  );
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
    if (cmd === "status") return statusCmd(rest);
    if (cmd === "plan") return await planCmd(rest);
    if (cmd === "seal") return await sealCmd(rest);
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
