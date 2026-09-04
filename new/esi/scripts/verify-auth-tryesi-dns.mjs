#!/usr/bin/env node
/**
 * Verify auth.tryesi.com DNS + AWS GoTrue health.
 * Does not call supabase.co (cloud leftover).
 */

const AUTH_HOST = process.env.ESI_SUPABASE_AUTH_HOST || "auth.tryesi.com";
const AUTH_URL = `https://${AUTH_HOST}`;

async function checkDns() {
  try {
    const res = await fetch(`${AUTH_URL}/auth/v1/health`, { redirect: "follow" });
    const body = await res.text();
    console.log(`${AUTH_HOST}/auth/v1/health → HTTP ${res.status}`);
    if (res.ok) console.log("  body:", body.slice(0, 120));
    return res.status > 0 && res.status < 500;
  } catch (err) {
    console.log(`${AUTH_HOST} → ERROR: ${err.message}`);
    return false;
  }
}

async function main() {
  console.log("Auth domain check for AWS GoTrue (auth.tryesi.com)\n");
  const customOk = await checkDns();

  if (customOk) {
    console.log("\n✓ auth.tryesi.com is live. NEXT_PUBLIC_SUPABASE_URL should be this host.");
  } else {
    console.log("\n○ auth.tryesi.com not ready yet (DNS/SSL or GoTrue health pending).");
  }

  process.exit(customOk ? 0 : 1);
}

main();
