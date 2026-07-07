#!/usr/bin/env node
/**
 * Lists Supabase migration files that differ from a base git ref (default: origin/main).
 * Run from repo root (nana) or from new/esi — finds git root automatically.
 *
 * Usage:
 *   node new/esi/scripts/check-pending-supabase-migrations.mjs
 *   node new/esi/scripts/check-pending-supabase-migrations.mjs origin/staging
 *
 * If any files are listed, apply them on the Supabase project (test vs prod) before shipping.
 */
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const MIGRATIONS_PREFIX = "new/esi/supabase/migrations/";

function gitRoot() {
  try {
    return execSync("git rev-parse --show-toplevel", { encoding: "utf8" }).trim();
  } catch {
    process.stderr.write(
      "[check-pending-supabase-migrations] Run inside the git repository (nana root).\n"
    );
    process.exit(1);
  }
}

const base = process.argv[2] || "origin/main";
const root = gitRoot();
process.chdir(root);

let diff;
try {
  diff = execSync(`git diff --name-only ${base}...HEAD -- ${MIGRATIONS_PREFIX}`, {
    encoding: "utf8",
  }).trim();
} catch (e) {
  process.stderr.write(
    `[check-pending-supabase-migrations] git diff failed (is ${base} fetched?). Try: git fetch origin\n${e?.message || e}\n`
  );
  process.exit(1);
}

const files = diff
  .split(/\r?\n/)
  .map((s) => s.trim())
  .filter(Boolean)
  .filter((f) => f.endsWith(".sql"));

if (files.length === 0) {
  process.stdout.write(
    `[check-pending-supabase-migrations] No pending migration files vs ${base}.\n`
  );
  process.exit(0);
}

process.stdout.write(
  `\n[check-pending-supabase-migrations] ${files.length} migration file(s) differ from ${base}.\n` +
    `Apply these on Supabase (esi-test DB before staging ship; production DB before main) before release:\n\n`
);
for (const f of files.sort()) {
  process.stdout.write(`  • ${f}\n`);
}
process.stdout.write(
  `\nSQL: paste each file in Supabase → SQL Editor, or: supabase db push (linked to that project).\n\n`
);
process.exit(0);
