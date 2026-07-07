#!/usr/bin/env node
/**
 * Verify tryesi.com points at Vercel esi-main (not GoDaddy parking).
 */

const HOSTS = ["tryesi.com", "www.tryesi.com"];
const PATHS = ["/", "/echo", "/api/rhino/setup/version"];
const VERCEL_IP = "76.76.21.21";

async function checkHost(host) {
  let ok = true;
  try {
    const res = await fetch(`https://${host}/`, { redirect: "follow" });
    const html = await res.text();
    const isVercel = Boolean(res.headers.get("x-vercel-id"));
    const isEsi = html.includes("esi-landing--aba") || html.includes("Esi");
    const isGoDaddyParking = html.includes("Go Daddy Website Builder") || html.includes("launching soon");

    console.log(`\n${host}:`);
    console.log(`  HTTP ${res.status}  vercel=${isVercel}  esi-app=${isEsi}  godaddy-parking=${isGoDaddyParking}`);

    if (isGoDaddyParking) {
      console.log("  FAIL: still on GoDaddy Coming Soon — update DNS + disable Website Builder");
      ok = false;
    } else if (!isEsi && !isVercel) {
      console.log("  WARN: response does not look like esi-main yet");
      ok = false;
    }
  } catch (err) {
    console.log(`\n${host}: ERROR ${err.message}`);
    ok = false;
  }
  return ok;
}

async function main() {
  console.log("DNS check (tryesi.com → Vercel esi-main)");
  console.log(`Expected apex A includes ${VERCEL_IP} (or Vercel anycast)`);

  let allOk = true;
  for (const host of HOSTS) {
    const ok = await checkHost(host);
    if (!ok) allOk = false;
  }

  for (const path of PATHS) {
    try {
      const res = await fetch(`https://tryesi.com${path}`, { redirect: "follow" });
      console.log(`  ${path} → ${res.status}`);
    } catch (err) {
      console.log(`  ${path} → ERROR`);
      allOk = false;
    }
  }

  process.exit(allOk ? 0 : 1);
}

main();
