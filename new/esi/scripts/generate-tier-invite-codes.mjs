#!/usr/bin/env node
/**
 * Generate invite codes for Pro+ (PRO-) and Plus (PLUS-), or Pro Beta (ESI-).
 *
 * Usage:
 *   node scripts/generate-tier-invite-codes.mjs --tier pro-plus --count 50
 *   node scripts/generate-tier-invite-codes.mjs --tier plus --count 50
 *   node scripts/generate-tier-invite-codes.mjs --tier pro-beta --count 100
 *
 * Output under secrets/<tier>-invites/ (gitignored).
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

const TIERS = {
  "pro-beta": { prefix: "ESI", cohort: "pro-beta", folder: "pro-beta-invites" },
  "pro-plus": { prefix: "PRO", cohort: "pro-plus", folder: "pro-plus-invites" },
  plus: { prefix: "PLUS", cohort: "plus", folder: "plus-invites" },
};

function parseArgs(argv) {
  const opts = { count: 50, tier: "pro-plus" };
  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--count" && argv[i + 1]) opts.count = Number(argv[++i]);
    else if (arg === "--tier" && argv[i + 1]) opts.tier = argv[++i];
    else if (arg === "--help" || arg === "-h") {
      console.log(
        "Usage: node scripts/generate-tier-invite-codes.mjs --tier pro-plus|plus|pro-beta [--count N]"
      );
      process.exit(0);
    }
  }
  if (!TIERS[opts.tier]) {
    throw new Error(`--tier must be one of: ${Object.keys(TIERS).join(", ")}`);
  }
  if (!Number.isInteger(opts.count) || opts.count < 1 || opts.count > 50_000) {
    throw new Error("--count must be an integer between 1 and 50000");
  }
  return opts;
}

function randomBase32(length) {
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

function generateCode(prefix) {
  return `${prefix}-${randomBase32(5)}-${randomBase32(5)}-${randomBase32(5)}`;
}

function main() {
  const opts = parseArgs(process.argv);
  const tier = TIERS[opts.tier];
  const outDir = path.join(ROOT, "secrets", tier.folder);
  fs.mkdirSync(outDir, { recursive: true, mode: 0o700 });

  const codes = [];
  const set = new Set();
  while (codes.length < opts.count) {
    const code = generateCode(tier.prefix);
    if (set.has(code)) continue;
    set.add(code);
    codes.push(code);
  }

  const generatedAt = new Date().toISOString();
  const rows = codes.map((code) => ({
    code,
    cohort_id: tier.cohort,
    note: `Generated locally single-use ${opts.tier} invite`,
    complimentary: false,
    reusable: false,
  }));

  fs.writeFileSync(path.join(outDir, "codes.txt"), `${codes.join("\n")}\n`, { mode: 0o600 });

  const csvHeader = "code,cohort_id,note,complimentary,reusable";
  const csvBody = rows
    .map((r) => [r.code, r.cohort_id, r.note, r.complimentary, r.reusable].join(","))
    .join("\n");
  fs.writeFileSync(path.join(outDir, "codes.csv"), `${csvHeader}\n${csvBody}\n`, {
    mode: 0o600,
  });

  const sqlValues = rows
    .map(
      (r) =>
        `  ('${r.code}', '${r.cohort_id}', '${r.note.replace(/'/g, "''")}', false, false)`
    )
    .join(",\n");

  const sql = `-- ${opts.tier} invite codes ${opts.count} rows ${generatedAt}

INSERT INTO invite_codes (code, cohort_id, note, complimentary, reusable)
VALUES
${sqlValues}
ON CONFLICT (code) DO NOTHING;
`;
  fs.writeFileSync(path.join(outDir, "import.sql"), sql, { mode: 0o600 });

  fs.writeFileSync(
    path.join(outDir, "manifest.json"),
    `${JSON.stringify(
      {
        generatedAt,
        tier: opts.tier,
        cohort: tier.cohort,
        prefix: tier.prefix,
        count: opts.count,
        sample: codes[0],
        warning: `Never commit secrets/${tier.folder}/`,
      },
      null,
      2
    )}\n`,
    { mode: 0o644 }
  );

  console.log(`Generated ${opts.count} ${opts.tier} invite codes`);
  console.log(`  cohort: ${tier.cohort}`);
  console.log(`  prefix: ${tier.prefix}-`);
  console.log(`  folder: ${outDir}`);
  console.log(`  sample: ${codes[0]}`);
  console.log(`  import: ${path.join(outDir, "import.sql")}`);
}

main();
