#!/usr/bin/env node
/**
 * Apply II.I archived_at migration on a Supabase project.
 *
 * Needs SUPABASE_ACCESS_TOKEN + project URL:
 *   ESI_TEST: NEXT_PUBLIC_SUPABASE_URL from .env.test.local (yxpoed…)
 *   ESI_MAIN / prod: ESI_MAIN_NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_URL (etboiir…)
 *
 *   node scripts/apply-ii1-moment-archived-at.mjs --test
 *   node scripts/apply-ii1-moment-archived-at.mjs --main
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (!m) continue;
    let val = m[2].trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[m[1]]) process.env[m[1]] = val;
  }
}

loadEnvFile(path.join(ROOT, ".env.local"));
loadEnvFile(path.join(ROOT, ".env.test.local"));
loadEnvFile(path.join(ROOT, ".env.main.local"));

const targetMain = process.argv.includes("--main");
const targetTest = process.argv.includes("--test") || !targetMain;

const url = targetMain
  ? (
      process.env.ESI_MAIN_NEXT_PUBLIC_SUPABASE_URL?.trim() ||
      process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
      ""
    )
  : (
      process.env.ESI_TEST_NEXT_PUBLIC_SUPABASE_URL?.trim() ||
      process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
      ""
    );

const token = process.env.SUPABASE_ACCESS_TOKEN?.trim();
if (!url || !token) {
  console.error(
    "Need SUPABASE_ACCESS_TOKEN and a project URL (.env.local / .env.test.local / .env.main.local).",
  );
  process.exit(1);
}

const ref = new URL(url).host.split(".")[0];
const sql = fs.readFileSync(
  path.join(ROOT, "supabase/migrations/20260823120000_ii1_moment_archived_at.sql"),
  "utf8",
);

const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ query: sql }),
});
const text = await res.text();
console.log("target:", targetMain ? "main/prod" : "test");
console.log("ref:", ref);
console.log("status:", res.status);
if (!res.ok) {
  console.error(text.slice(0, 800));
  process.exit(1);
}
console.log("archived_at migration applied");
