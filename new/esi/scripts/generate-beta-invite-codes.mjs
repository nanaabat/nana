#!/usr/bin/env node
/**
 * Generate cryptographically secure beta invite codes (local only).
 *
 * Usage:
 *   node scripts/generate-beta-invite-codes.mjs
 *   node scripts/generate-beta-invite-codes.mjs --count 1000 --cohort beta-jun-2026
 *
 * Output (gitignored under secrets/beta-invites/):
 *   codes.txt          — one code per line (plaintext, local distribution)
 *   codes.csv          — Supabase-friendly import
 *   import.sql         — SQL INSERT batch
 *   codes.enc.json     — AES-256-GCM encrypted bundle
 *   .vault-key         — 32-byte encryption key (keep offline; never commit)
 *   manifest.json      — generation metadata (no codes)
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

/** Crockford Base32 — no I/L/O/U to avoid confusion when typing codes. */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

function parseArgs(argv) {
  const opts = {
    count: 1000,
    cohort: `beta-${new Date().toISOString().slice(0, 10)}`,
    prefix: "ESI",
    segmentBytes: 5,
    segments: 3,
    outDir: path.join(ROOT, "secrets", "beta-invites"),
  };

  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--count" && argv[i + 1]) opts.count = Number(argv[++i]);
    else if (arg === "--cohort" && argv[i + 1]) opts.cohort = argv[++i];
    else if (arg === "--out" && argv[i + 1]) opts.outDir = path.resolve(argv[++i]);
    else if (arg === "--help" || arg === "-h") {
      console.log(`Usage: node scripts/generate-beta-invite-codes.mjs [--count N] [--cohort id] [--out dir]`);
      process.exit(0);
    }
  }

  if (!Number.isInteger(opts.count) || opts.count < 1 || opts.count > 50_000) {
    throw new Error("--count must be an integer between 1 and 50000");
  }

  return opts;
}

function randomBase32(length) {
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return out;
}

function generateCode(prefix, segmentBytes, segments) {
  const parts = [];
  for (let i = 0; i < segments; i++) {
    parts.push(randomBase32(segmentBytes));
  }
  return `${prefix}-${parts.join("-")}`;
}

function generateUniqueCodes(count, prefix, segmentBytes, segments) {
  const set = new Set();
  const codes = [];
  let attempts = 0;
  const maxAttempts = count * 20;

  while (codes.length < count) {
    if (++attempts > maxAttempts) {
      throw new Error("Could not generate enough unique codes — increase segment length");
    }
    const code = generateCode(prefix, segmentBytes, segments);
    if (set.has(code)) continue;
    set.add(code);
    codes.push(code);
  }

  return codes;
}

function loadOrCreateVaultKey(keyPath) {
  if (fs.existsSync(keyPath)) {
    const key = fs.readFileSync(keyPath);
    if (key.length !== 32) {
      throw new Error(`.vault-key must be 32 bytes — delete and re-run to regenerate`);
    }
    return key;
  }
  const key = crypto.randomBytes(32);
  fs.writeFileSync(keyPath, key, { mode: 0o600 });
  return key;
}

function encryptPayload(key, payload) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    v: 1,
    alg: "aes-256-gcm",
    iv: iv.toString("base64"),
    tag: tag.toString("base64"),
    data: encrypted.toString("base64"),
  };
}

function csvEscape(value) {
  const s = String(value);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function main() {
  const opts = parseArgs(process.argv);
  fs.mkdirSync(opts.outDir, { recursive: true, mode: 0o700 });

  const keyPath = path.join(opts.outDir, ".vault-key");
  const vaultKey = loadOrCreateVaultKey(keyPath);

  const codes = generateUniqueCodes(opts.count, opts.prefix, opts.segmentBytes, opts.segments);
  const generatedAt = new Date().toISOString();

  const rows = codes.map((code) => ({
    code,
    cohort_id: opts.cohort,
    note: "Generated locally — single-use beta invite",
    complimentary: false,
    reusable: false,
  }));

  const txtPath = path.join(opts.outDir, "codes.txt");
  const csvPath = path.join(opts.outDir, "codes.csv");
  const sqlPath = path.join(opts.outDir, "import.sql");
  const encPath = path.join(opts.outDir, "codes.enc.json");
  const manifestPath = path.join(opts.outDir, "manifest.json");

  fs.writeFileSync(txtPath, `${codes.join("\n")}\n`, { mode: 0o600 });

  const csvHeader = "code,cohort_id,note,complimentary,reusable";
  const csvBody = rows
    .map((r) =>
      [r.code, r.cohort_id, r.note, r.complimentary, r.reusable].map(csvEscape).join(","),
    )
    .join("\n");
  fs.writeFileSync(csvPath, `${csvHeader}\n${csvBody}\n`, { mode: 0o600 });

  const sqlValues = rows
    .map(
      (r) =>
        `  ('${r.code.replace(/'/g, "''")}', '${r.cohort_id.replace(/'/g, "''")}', '${r.note.replace(/'/g, "''")}', false, false)`,
    )
    .join(",\n");

  const schemaPatch = `-- Required if invite_codes exists without complimentary/reusable (run once before import)
alter table public.invite_codes
  add column if not exists complimentary boolean not null default false;

alter table public.invite_codes
  add column if not exists reusable boolean not null default false;
`;

  const schemaPatchPath = path.join(opts.outDir, "schema-patch.sql");
  fs.writeFileSync(schemaPatchPath, schemaPatch, { mode: 0o600 });

  const sqlMinimalValues = rows
    .map(
      (r) =>
        `  ('${r.code.replace(/'/g, "''")}', '${r.cohort_id.replace(/'/g, "''")}', '${r.note.replace(/'/g, "''")}')`,
    )
    .join(",\n");

  const sqlMinimal = `-- Beta invite codes (minimal schema) — ${opts.count} rows — ${generatedAt}
-- Use only if complimentary/reusable columns do not exist yet.

INSERT INTO invite_codes (code, cohort_id, note)
VALUES
${sqlMinimalValues}
ON CONFLICT (code) DO NOTHING;
`;
  fs.writeFileSync(path.join(opts.outDir, "import-minimal.sql"), sqlMinimal, { mode: 0o600 });

  const sql = `-- Beta invite codes — ${opts.count} rows — ${generatedAt}
-- Step 1: run schema-patch.sql once if you see "column complimentary does not exist"
-- Step 2: run this file

${schemaPatch}

INSERT INTO invite_codes (code, cohort_id, note, complimentary, reusable)
VALUES
${sqlValues}
ON CONFLICT (code) DO NOTHING;
`;
  fs.writeFileSync(sqlPath, sql, { mode: 0o600 });

  const encrypted = encryptPayload(vaultKey, {
    generatedAt,
    cohort: opts.cohort,
    count: opts.count,
    codes: rows,
  });
  fs.writeFileSync(encPath, `${JSON.stringify(encrypted, null, 2)}\n`, { mode: 0o600 });

  const manifest = {
    generatedAt,
    cohort: opts.cohort,
    count: opts.count,
    prefix: opts.prefix,
    entropyBitsPerCode: opts.segmentBytes * opts.segments * 8,
    files: {
      plaintext: path.basename(txtPath),
      csv: path.basename(csvPath),
      sql: path.basename(sqlPath),
      encrypted: path.basename(encPath),
      vaultKey: path.basename(keyPath),
    },
    warning: "Never commit secrets/beta-invites/. Store .vault-key offline.",
  };
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o644 });

  console.log(`Generated ${opts.count} beta invite codes`);
  console.log(`  cohort: ${opts.cohort}`);
  console.log(`  folder: ${opts.outDir}`);
  console.log(`  sample: ${codes[0]} … ${codes[codes.length - 1]}`);
  console.log("");
  console.log("Files (local only, gitignored):");
  console.log(`  ${txtPath}`);
  console.log(`  ${csvPath}`);
  console.log(`  ${sqlPath}`);
  console.log(`  ${encPath}`);
  console.log(`  ${keyPath}`);
}

main();
