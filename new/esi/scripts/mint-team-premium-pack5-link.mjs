#!/usr/bin/env node
/**
 * Mint a single-use Core Plus · Team of 5 invite + print checkout URL.
 *
 * Usage (from new/esi):
 *   node scripts/mint-team-premium-pack5-link.mjs
 *   node scripts/mint-team-premium-pack5-link.mjs --note "Studio pilot"
 *
 * Requires SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (or NEXT_PUBLIC_SUPABASE_URL).
 * Or POST /api/admin/team-premium-pack5 while signed in as admin (beta_invites).
 */
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
try {
  const { config } = await import("dotenv");
  config({ path: path.join(__dirname, "..", ".env.local") });
  config({ path: path.join(__dirname, "..", ".env") });
} catch {
  // CI passes env vars directly; dotenv is optional for local .env.local
}

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const COHORT = "teams-premium-pack5";
const SEATS = 5;
const MONTHLY = 300;

function randomSegment(bytes) {
  const buf = crypto.randomBytes(bytes);
  let out = "";
  for (let i = 0; i < bytes; i++) out += ALPHABET[buf[i] % ALPHABET.length];
  return out;
}

function generateCode() {
  return `TPACK-${randomSegment(5)}-${randomSegment(5)}-${randomSegment(5)}`;
}

function parseArgs(argv) {
  let note = "";
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === "--note" && argv[i + 1]) note = argv[++i];
  }
  return { note };
}

async function main() {
  const { note } = parseArgs(process.argv);
  const url =
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.ESI_MAIN_NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.ESI_MAIN_SUPABASE_SERVICE_ROLE_KEY;
  const base = (process.env.NEXT_PUBLIC_APP_URL || "https://tryesi.com").replace(/\/+$/, "");

  if (!url || !key) {
    console.error(`
Missing Supabase credentials. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local

Or mint from the browser (admin with beta_invites):

  POST ${base}/api/admin/team-premium-pack5
`);
    process.exit(1);
  }

  const sb = createClient(url, key, { auth: { persistSession: false } });
  let code = generateCode();
  let row = null;

  for (let attempt = 0; attempt < 8; attempt++) {
    const { data, error } = await sb
      .from("invite_codes")
      .insert({
        code,
        cohort_id: COHORT,
        complimentary: false,
        reusable: false,
        first_month_free: false,
        note: note.trim() || `CLI mint Core Plus team of ${SEATS} ($${MONTHLY}/mo)`,
      })
      .select("code")
      .maybeSingle();

    if (!error && data) {
      row = data;
      break;
    }
    if (error && !/duplicate|unique/i.test(error.message)) {
      console.error("Insert failed:", error.message);
      process.exit(1);
    }
    code = generateCode();
  }

  if (!row) {
    console.error("Could not mint a unique code.");
    process.exit(1);
  }

  const checkoutPath = `/checkout?product=teams-premium-pack5&invite=${encodeURIComponent(row.code)}`;
  const checkoutUrl = `${base}${checkoutPath}`;

  console.log(JSON.stringify({ invite_code: row.code, checkout_url: checkoutUrl, seats: SEATS, monthly_usd: MONTHLY }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
