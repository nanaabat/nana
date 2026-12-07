#!/usr/bin/env node
/**
 * Apply new/esi/supabase/doud-migrations to Doud's own Postgres.
 * Uses DOUD_DATABASE_URL only. Refuses a tryesi or esixvv database.
 * Does not read ESI_TEST_SUPABASE_DB_URL, ESI_MAIN database URLs, or SUPABASE_SERVICE_ROLE_KEY.
 *
 *   DOUD_DATABASE_URL=postgres://... node scripts/apply-doud-migrations.mjs
 *
 * This script prints the plan and exits. It does not open a connection.
 * Run the SQL with psql when the Doud database is ready:
 *   psql "$DOUD_DATABASE_URL" -f supabase/doud-migrations/20261207160000_doud_click_scores.sql
 */
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "supabase", "doud-migrations");
const url = (process.env.DOUD_DATABASE_URL ?? "").trim();
const files = readdirSync(dir).filter((name) => name.endsWith(".sql")).sort();

if (!url) {
  console.error("Set DOUD_DATABASE_URL to Doud's Postgres URL. This script will not use the Esi database.");
  process.exit(1);
}
if (/tryesi\.com|esixvv\.com/i.test(url)) {
  console.error("DOUD_DATABASE_URL points at an Esi host. Refusing to apply Doud migrations there.");
  process.exit(1);
}

console.log(`Doud migration set (${files.length} file${files.length === 1 ? "" : "s"}):`);
for (const file of files) console.log(`  supabase/doud-migrations/${file}`);
console.log("Not applied. Run psql against DOUD_DATABASE_URL when the Doud database is ready.");
