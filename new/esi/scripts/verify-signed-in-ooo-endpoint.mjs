#!/usr/bin/env node
/**
 * Sign in (service-role magic link → OTP) and print /api/ooo/session ooo_endpoint.
 *
 * Env (production / tryesi.com):
 *   SUPABASE_URL or NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY (preferred for verifyOtp)
 *   ESI_ADMIN_EMAILS (first address used)
 *   BASE (default https://tryesi.com)
 */
import { createClient } from "@supabase/supabase-js";

const BASE = (process.env.BASE || process.env.SMOKE_BASE || "https://tryesi.com").replace(
  /\/$/,
  "",
);
const url = (
  process.env.SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  ""
).replace(/\/$/, "");
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const anonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  serviceKey;
const adminEmails = (process.env.ESI_ADMIN_EMAILS || "")
  .split(/[,;\s]+/)
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

if (!url || !serviceKey || !adminEmails.length) {
  console.error(
    "Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY / ESI_ADMIN_EMAILS",
  );
  process.exit(1);
}

const email = adminEmails[0];
const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const { data, error } = await admin.auth.admin.generateLink({
  type: "magiclink",
  email,
});
if (error || !data?.properties?.hashed_token) {
  console.error("generateLink failed:", error?.message || "no hashed_token");
  process.exit(1);
}

const anon = createClient(url, anonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const verified = await anon.auth.verifyOtp({
  token_hash: data.properties.hashed_token,
  type: "email",
});
if (verified.error || !verified.data.session?.access_token) {
  console.error("verifyOtp failed:", verified.error?.message || "no session");
  process.exit(1);
}

const token = verified.data.session.access_token;
const res = await fetch(`${BASE}/api/ooo/session`, {
  headers: {
    Authorization: `Bearer ${token}`,
    Accept: "application/json",
  },
});
const body = await res.json().catch(() => ({}));
console.log("base", BASE);
console.log("http", res.status);
console.log("email_domain", email.includes("@") ? email.split("@")[1] : "(unknown)");
console.log("ready", body.ready);
console.log("ooo_endpoint", body.ooo_endpoint || null);
console.log("block_reason", body.block_reason || null);
console.log("dev_preview", body.dev_preview === true);
console.log(
  "core_token_present",
  typeof body.core_token === "string" && body.core_token.length > 0,
);

const expected =
  process.env.EXPECTED_OOO_ENDPOINT?.trim() ||
  "https://ooo-esi-main.tryesi.com";
const ok =
  res.status === 200 &&
  String(body.ooo_endpoint || "").replace(/\/+$/, "") ===
    expected.replace(/\/+$/, "");
if (!ok) {
  console.error(
    `FAIL: expected ooo_endpoint=${expected}, got ${body.ooo_endpoint || "(missing)"}`,
  );
  process.exit(1);
}
console.log("PASS: signed-in session points at AWS Core");
