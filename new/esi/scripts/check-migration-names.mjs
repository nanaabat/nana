#!/usr/bin/env node
/**
 * Fail if supabase migration filenames are not YYYYMMDDHHMMSS_slug.sql
 * (or the repo's existing YYYYMMDDHHMMSS_*.sql pattern).
 *
 * Usage (from repo root or new/esi):
 *   node new/esi/scripts/check-migration-names.mjs
 */
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "supabase", "migrations");
const PATTERN = /^\d{14}_[a-z0-9][a-z0-9_-]*\.sql$/i;

let bad = [];
try {
  bad = readdirSync(DIR)
    .filter((f) => f.endsWith(".sql"))
    .filter((f) => !PATTERN.test(f));
} catch (e) {
  process.stderr.write(`[check-migration-names] Cannot read ${DIR}: ${e?.message || e}\n`);
  process.exit(1);
}

if (bad.length === 0) {
  process.stdout.write("[check-migration-names] OK — all migration filenames match YYYYMMDDHHMMSS_slug.sql\n");
  process.exit(0);
}

process.stderr.write(
  `[check-migration-names] ${bad.length} invalid migration filename(s):\n` +
    bad.map((f) => `  • ${f}\n`).join("") +
    "Expected: YYYYMMDDHHMMSS_descriptive_slug.sql\n"
);
process.exit(1);
