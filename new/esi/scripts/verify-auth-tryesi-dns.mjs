#!/usr/bin/env node
/**
 * Verify auth.tryesi.com DNS + Supabase custom hostname health.
 */

const AUTH_HOST = process.env.ESI_SUPABASE_AUTH_HOST || "auth.tryesi.com";
const PROJECT_REF = process.env.ESI_MAIN_SUPABASE_REF || "etboiirlkvsrlfgwwsaj";
const AUTH_URL = `https://${AUTH_HOST}`;

async function checkDns() {
  try {
    const res = await fetch(`${AUTH_URL}/auth/v1/health`, { redirect: "follow" });
    const body = await res.text();
    console.log(`${AUTH_HOST}/auth/v1/health → HTTP ${res.status}`);
    if (res.ok) console.log("  body:", body.slice(0, 120));
    // Supabase auth health returns 401 without apikey — still proves DNS + SSL work.
    return res.status > 0 && res.status < 500;
  } catch (err) {
    console.log(`${AUTH_HOST} → ERROR: ${err.message}`);
    return false;
  }
}

async function checkDefault() {
  const url = `https://${PROJECT_REF}.supabase.co/auth/v1/health`;
  const res = await fetch(url);
  console.log(`${PROJECT_REF}.supabase.co/auth/v1/health → HTTP ${res.status}`);
  return res.status > 0 && res.status < 500;
}

async function main() {
  console.log("Auth domain check for production Google sign-in branding\n");
  const defaultOk = await checkDefault();
  const customOk = await checkDns();

  if (customOk) {
    console.log("\n✓ auth.tryesi.com is live — update NEXT_PUBLIC_SUPABASE_URL and redeploy esi-main.");
  } else {
    console.log("\n○ auth.tryesi.com not ready yet (DNS/SSL or Supabase activation pending).");
    console.log("  Run: node scripts/setup-tryesi-auth-branding.mjs");
  }

  process.exit(defaultOk ? 0 : 1);
}

main();
