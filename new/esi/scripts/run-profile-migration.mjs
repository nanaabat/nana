/**
 * Apply user_profiles + profile_moments migration via Supabase SQL API or direct Postgres.
 * Requires SUPABASE_DB_URL or DATABASE_URL in .env.local (Settings → Database → Connection string).
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const migrationPath = resolve(
  root,
  "supabase/migrations/20260603120000_user_profiles_and_moments.sql"
);

function loadEnvFile(path) {
  if (!existsSync(path)) return;
  const text = readFileSync(path, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

loadEnvFile(resolve(root, ".env.local"));
loadEnvFile(resolve(root, ".env.main.local"));

const dbUrl = process.env.SUPABASE_DB_URL || process.env.DATABASE_URL;

async function runWithPg(sql) {
  let pg;
  try {
    pg = await import("pg");
  } catch {
    return { ok: false, error: "pg package not installed. Run: npm install pg" };
  }
  const client = new pg.default.Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
  await client.connect();
  try {
    await client.query(sql);
    return { ok: true };
  } finally {
    await client.end();
  }
}

async function main() {
  const sql = readFileSync(migrationPath, "utf8");
  if (!dbUrl) {
    console.error(
      "Missing SUPABASE_DB_URL or DATABASE_URL in .env.local.\n" +
        "Supabase Dashboard → Project Settings → Database → Connection string (URI).\n" +
        "Then run: node scripts/run-profile-migration.mjs"
    );
    process.exit(1);
  }

  console.log("Applying migration:", migrationPath);
  const result = await runWithPg(sql);
  if (!result.ok) {
    console.error(result.error);
    console.error(
      "\nFallback: paste the SQL file into Supabase Dashboard → SQL Editor and run it manually."
    );
    process.exit(1);
  }
  console.log("Migration applied successfully.");
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
